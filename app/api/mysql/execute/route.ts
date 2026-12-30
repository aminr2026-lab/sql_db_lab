import { NextResponse } from "next/server";
import mysql from "mysql2/promise";

export async function GET() {
  const host = process.env.MYSQL_HOST || "mysql";
  const port = Number(process.env.MYSQL_PORT || "3306");
  const user = process.env.MYSQL_USER || "vpnadmin";
  const password = process.env.MYSQL_PASSWORD || "vpnpass";
  const database = process.env.MYSQL_DATABASE || "vpndb";

  let connection: mysql.Connection | null = null;
  try {
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      connectTimeout: 10000,
      allowPublicKeyRetrieval: true,
    });
    const [rows] = await connection.query(
      "SELECT AuditId, Action, SqlText, Status, RowCount, DurationMs, ExecutedAtUTC FROM MySqlAuditLog ORDER BY AuditId DESC LIMIT 50"
    );
    return NextResponse.json({ entries: Array.isArray(rows) ? rows : [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load MySQL audit log.";
    return NextResponse.json({ entries: [], error: message }, { status: 200 });
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}

export async function POST(request: Request) {
  let body: {
    sql?: unknown;
    connection?: {
      host?: unknown;
      port?: unknown;
      user?: unknown;
      password?: unknown;
      database?: unknown;
      ssl?: unknown;
    };
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const sql = typeof body.sql === "string" ? body.sql.trim() : "";
  if (!sql) {
    return NextResponse.json({ error: "Enter a SQL query to run." }, { status: 400 });
  }

  const c = body.connection && typeof body.connection === "object" ? body.connection : {};
  const host = (typeof c.host === "string" && c.host.trim()) || process.env.MYSQL_HOST || "mysql";
  const port = Number((typeof c.port === "string" || typeof c.port === "number") && String(c.port).trim() ? c.port : process.env.MYSQL_PORT || "3306");
  const user = (typeof c.user === "string" && c.user.trim()) || process.env.MYSQL_USER || "vpnadmin";
  const password = (typeof c.password === "string" && c.password.length > 0) ? c.password : (process.env.MYSQL_PASSWORD || "vpnpass");
  const database = (typeof c.database === "string" && c.database.trim()) || process.env.MYSQL_DATABASE || "vpndb";
  const useSsl = Boolean(c.ssl);

  const startedAt = Date.now();
  let connection: mysql.Connection | null = null;
  try {
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      database,
      multipleStatements: false,
      connectTimeout: 10000,
      allowPublicKeyRetrieval: true,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });

    const [result, fields] = await connection.query(sql);
    const durationMs = Date.now() - startedAt;

    if (Array.isArray(result)) {
      const rows = result as Record<string, unknown>[];
      const columns =
        Array.isArray(fields) && fields.length > 0
          ? fields.map((f) => f.name)
          : rows.length > 0
            ? Object.keys(rows[0])
            : [];
      const rowCount = rows.length;
      await connection
        .execute(
          "INSERT INTO MySqlAuditLog (Action, SqlText, Status, RowCount, DurationMs) VALUES (?, ?, ?, ?, ?)",
          [sql.split(/\s+/)[0]?.toUpperCase() || "QUERY", sql.slice(0, 500), "OK", rowCount, durationMs]
        )
        .catch(() => {});
      return NextResponse.json({
        columns,
        rows: rows.slice(0, 500),
        rowCount,
        durationMs,
      });
    }

    const header = result as mysql.ResultSetHeader;
    const affectedRows = header.affectedRows ?? 0;
    await connection
      .execute(
        "INSERT INTO MySqlAuditLog (Action, SqlText, Status, RowCount, DurationMs) VALUES (?, ?, ?, ?, ?)",
        [sql.split(/\s+/)[0]?.toUpperCase() || "QUERY", sql.slice(0, 500), "OK", affectedRows, durationMs]
      )
      .catch(() => {});
    return NextResponse.json({
      columns: [],
      rows: [],
      rowCount: 0,
      affectedRows,
      insertId: header.insertId ?? null,
      durationMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "MySQL query failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  } finally {
    if (connection) {
      await connection.end().catch(() => {});
    }
  }
}
