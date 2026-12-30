import "server-only";
import { createHash } from "node:crypto";
import { getDemoSeedDepartments, getDemoSeedEmployees } from "@/lib/db/demo-repository";
import { getSqlStudioPool, sql, sqlStudioState } from "@/lib/db/sql-studio";

const seedKey = "staffsql-fictional-employees";
const seedVersion = 1;

type SeedStatus = {
  state: "disabled" | "incomplete" | "pending" | "applied" | "unavailable";
  missingKeys?: string[];
  version?: number;
  insertedDepartments?: number;
  insertedEmployees?: number;
  skippedEmployees?: number;
};

type SeedSyncResult = { state: "applied"; version: number; insertedDepartments: number; insertedEmployees: number; skippedEmployees: number };

function contentHash(): string {
  const employees = getDemoSeedEmployees().map(({ firstName, lastName, email, department, title, salary, hireDate, status }) => ({ firstName, lastName, email, department, title, salary, hireDate, status }));
  return createHash("sha256").update(JSON.stringify({ version: seedVersion, departments: getDemoSeedDepartments(), employees })).digest("hex");
}

async function ensureSeedHistoryTable(transaction: sql.Transaction): Promise<void> {
  await transaction.request().query(`
    IF OBJECT_ID(N'dbo.StaffSQLSeedHistory', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.StaffSQLSeedHistory
      (
        SeedKey nvarchar(80) NOT NULL CONSTRAINT PK_StaffSQLSeedHistory PRIMARY KEY,
        SeedVersion int NOT NULL,
        ContentHash char(64) NOT NULL,
        InsertedDepartments int NOT NULL,
        InsertedEmployees int NOT NULL,
        SkippedEmployees int NOT NULL,
        AppliedAtUtc datetime2(3) NOT NULL CONSTRAINT DF_StaffSQLSeedHistory_AppliedAtUtc DEFAULT SYSUTCDATETIME()
      );
    END;
    IF OBJECT_ID(N'dbo.StaffSQLSchemaVersion', N'U') IS NULL
      THROW 51001, 'StaffSQLSchemaVersion is missing. Run the selected setup script first.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.StaffSQLSchemaVersion WHERE Version = 3)
      INSERT dbo.StaffSQLSchemaVersion (Version) VALUES (3);
  `);
}

export async function getSeedSyncStatus(): Promise<SeedStatus> {
  const studio = sqlStudioState();
  if (studio.state === "disabled") return { state: "disabled" };
  if (studio.state === "incomplete") return { state: "incomplete", missingKeys: studio.missingKeys };
  try {
    const pool = await getSqlStudioPool();
    const result = await pool.request().input("seedKey", sql.NVarChar(80), seedKey).query(`
      IF OBJECT_ID(N'dbo.StaffSQLSeedHistory', N'U') IS NULL
        SELECT CAST(NULL AS int) AS SeedVersion, CAST(NULL AS char(64)) AS ContentHash,
               CAST(NULL AS int) AS InsertedDepartments, CAST(NULL AS int) AS InsertedEmployees,
               CAST(NULL AS int) AS SkippedEmployees;
      ELSE
        SELECT SeedVersion, ContentHash, InsertedDepartments, InsertedEmployees, SkippedEmployees
        FROM dbo.StaffSQLSeedHistory WHERE SeedKey = @seedKey;`);
    const row = result.recordset?.[0] as Record<string, unknown> | undefined;
    if (!row || row.SeedVersion === null || Number(row.SeedVersion) !== seedVersion || String(row.ContentHash).trim() !== contentHash()) return { state: "pending" };
    return {
      state: "applied",
      version: Number(row.SeedVersion),
      insertedDepartments: Number(row.InsertedDepartments),
      insertedEmployees: Number(row.InsertedEmployees),
      skippedEmployees: Number(row.SkippedEmployees),
    };
  } catch {
    return { state: "unavailable" };
  }
}

export async function syncDemoSeed(): Promise<SeedSyncResult> {
  if (sqlStudioState().state !== "ready") throw new Error("The separate SQL Studio training connection is not ready.");
  const pool = await getSqlStudioPool();
  const coreSchema = await pool.request().query(`
    SELECT required.ObjectName FROM (
      SELECT N'dbo.Department' AS ObjectName, N'U' AS ObjectType UNION ALL
      SELECT N'dbo.Employee', N'U' UNION ALL SELECT N'dbo.AppUser', N'U' UNION ALL
      SELECT N'dbo.AuditEvent', N'U' UNION ALL SELECT N'dbo.StaffSQLSchemaVersion', N'U'
    ) AS required WHERE OBJECT_ID(required.ObjectName, required.ObjectType) IS NULL;`);
  if (coreSchema.recordset.length) throw new Error("Run the selected StaffSQL SQL Server setup script before synchronizing seed data.");
  const transaction = new sql.Transaction(pool);
  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    await transaction.request().query(`
      SET XACT_ABORT ON;
      DECLARE @lockResult int;
      EXEC @lockResult = sys.sp_getapplock @Resource = N'StaffSQLDemoSeed-v1', @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 15000;
      IF @lockResult < 0 THROW 51002, 'Could not acquire the StaffSQL seed synchronization lock.', 1;`);
    await ensureSeedHistoryTable(transaction);
    const hash = contentHash();
    const marker = await transaction.request().input("seedKey", sql.NVarChar(80), seedKey).query(`
      SELECT SeedVersion, ContentHash, InsertedDepartments, InsertedEmployees, SkippedEmployees
      FROM dbo.StaffSQLSeedHistory WITH (UPDLOCK, HOLDLOCK) WHERE SeedKey = @seedKey;`);
    const prior = marker.recordset?.[0] as Record<string, unknown> | undefined;
    if (prior && Number(prior.SeedVersion) === seedVersion && String(prior.ContentHash).trim() === hash) {
      await transaction.commit();
      return { state: "applied", version: seedVersion, insertedDepartments: Number(prior.InsertedDepartments), insertedEmployees: Number(prior.InsertedEmployees), skippedEmployees: Number(prior.SkippedEmployees) };
    }

    const departmentIds = new Map<string, number>();
    let insertedDepartments = 0;
    for (const department of getDemoSeedDepartments()) {
      const request = transaction.request().input("departmentName", sql.NVarChar(80), department.name);
      const found = await request.query("SELECT TOP (1) DepartmentID FROM dbo.Department WITH (UPDLOCK, HOLDLOCK) WHERE DepartmentName = @departmentName;");
      let id = Number(found.recordset?.[0]?.DepartmentID);
      if (!Number.isSafeInteger(id) || id < 1) {
        const inserted = await transaction.request().input("departmentName", sql.NVarChar(80), department.name).query(`
          INSERT INTO dbo.Department (DepartmentName) OUTPUT inserted.DepartmentID AS DepartmentID VALUES (@departmentName);`);
        id = Number(inserted.recordset?.[0]?.DepartmentID);
        insertedDepartments += 1;
      }
      departmentIds.set(department.name, id);
    }

    const seedEmployees = getDemoSeedEmployees();
    let insertedEmployees = 0;
    const batchSize = 150;
    for (let offset = 0; offset < seedEmployees.length; offset += batchSize) {
      const batch = seedEmployees.slice(offset, offset + batchSize);
      const request = transaction.request();
      const values = batch.map((employee, index) => {
        const base = index * 8;
        const departmentId = departmentIds.get(employee.department);
        if (!departmentId) throw new Error(`A seed department is missing: ${employee.department}`);
        request.input(`p${base}`, sql.NVarChar(60), employee.firstName);
        request.input(`p${base + 1}`, sql.NVarChar(60), employee.lastName);
        request.input(`p${base + 2}`, sql.NVarChar(254), employee.email);
        request.input(`p${base + 3}`, sql.Int, departmentId);
        request.input(`p${base + 4}`, sql.NVarChar(100), employee.title);
        request.input(`p${base + 5}`, sql.Decimal(12, 2), employee.salary);
        request.input(`p${base + 6}`, sql.Date, new Date(`${employee.hireDate}T00:00:00.000Z`));
        request.input(`p${base + 7}`, sql.NVarChar(20), employee.status);
        return `(@p${base}, @p${base + 1}, @p${base + 2}, @p${base + 3}, @p${base + 4}, @p${base + 5}, @p${base + 6}, @p${base + 7})`;
      });
      const result = await request.query(`
        INSERT INTO dbo.Employee (FirstName, LastName, Email, DepartmentID, JobTitle, Salary, HireDate, Status)
        SELECT seed.FirstName, seed.LastName, seed.Email, seed.DepartmentID, seed.JobTitle, seed.Salary, seed.HireDate, seed.Status
        FROM (VALUES ${values.join(",\n")}) AS seed(FirstName, LastName, Email, DepartmentID, JobTitle, Salary, HireDate, Status)
        WHERE NOT EXISTS (SELECT 1 FROM dbo.Employee AS existing WITH (UPDLOCK, HOLDLOCK) WHERE existing.Email = seed.Email);
        SELECT @@ROWCOUNT AS Inserted;`);
      insertedEmployees += Number(result.recordset?.[0]?.Inserted ?? 0);
    }

    const skippedEmployees = seedEmployees.length - insertedEmployees;
    const markerRequest = transaction.request()
      .input("seedKey", sql.NVarChar(80), seedKey)
      .input("seedVersion", sql.Int, seedVersion)
      .input("contentHash", sql.Char(64), hash)
      .input("insertedDepartments", sql.Int, insertedDepartments)
      .input("insertedEmployees", sql.Int, insertedEmployees)
      .input("skippedEmployees", sql.Int, skippedEmployees);
    await markerRequest.query(`
      IF EXISTS (SELECT 1 FROM dbo.StaffSQLSeedHistory WHERE SeedKey = @seedKey)
        UPDATE dbo.StaffSQLSeedHistory SET SeedVersion = @seedVersion, ContentHash = @contentHash,
          InsertedDepartments = @insertedDepartments, InsertedEmployees = @insertedEmployees,
          SkippedEmployees = @skippedEmployees, AppliedAtUtc = SYSUTCDATETIME() WHERE SeedKey = @seedKey;
      ELSE
        INSERT dbo.StaffSQLSeedHistory (SeedKey, SeedVersion, ContentHash, InsertedDepartments, InsertedEmployees, SkippedEmployees)
        VALUES (@seedKey, @seedVersion, @contentHash, @insertedDepartments, @insertedEmployees, @skippedEmployees);`);
    await transaction.commit();
    return { state: "applied", version: seedVersion, insertedDepartments, insertedEmployees, skippedEmployees };
  } catch (error) {
    try { await transaction.rollback(); } catch { /* Transaction may already be aborted by SQL Server. */ }
    throw error;
  }
}
