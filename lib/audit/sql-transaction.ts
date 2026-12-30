import "server-only";
import { getSqlPool, sql } from "@/lib/db/sqlserver";
import { allowAuditFields, type AuditAccessMode, type NewAuditEvent } from "./types";

export async function withSqlTransaction<T>(work: (transaction: sql.Transaction) => Promise<T>): Promise<T> {
  const transaction = new sql.Transaction(await getSqlPool());
  await transaction.begin();
  try {
    const result = await work(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
      // A stored procedure may already have rolled back the surrounding transaction.
    }
    throw error;
  }
}

function sqlAction(action: NewAuditEvent["action"]): string {
  switch (action) {
    case "employee.created":
    case "user.created":
      return "create";
    case "employee.updated":
    case "user.updated":
      return "update";
    case "employee.status_changed":
      return "status_change";
    case "employee.deactivated":
    case "user.deactivated":
      return "deactivate";
    case "employee.purged":
    case "user.purged":
      return "purge";
    case "user.provisioned":
      return "create";
  }
}

export async function recordSqlAuditEvent(
  transaction: sql.Transaction,
  event: NewAuditEvent,
  accessMode: Exclude<AuditAccessMode, "demo">,
): Promise<void> {
  const changedFieldsJson = JSON.stringify(allowAuditFields(event.changedFields));
  const request = transaction.request()
    .input("ActorEmail", sql.NVarChar(254), event.actorEmail.slice(0, 254))
    .input("EntityType", sql.NVarChar(20), event.entityType)
    .input("EntityID", sql.Int, event.entityId)
    .input("Action", sql.NVarChar(40), sqlAction(event.action))
    .input("AccessMode", sql.NVarChar(20), accessMode)
    .input("ChangedFieldsJson", sql.NVarChar(500), changedFieldsJson)
    .input("ReasonCode", sql.NVarChar(40), event.reasonCode);

  if (accessMode === "procedures") {
    await request.execute("dbo.AuditEvent_Record");
    return;
  }

  await request.query(`
    INSERT INTO dbo.AuditEvent
      (ActorEmail, EntityType, EntityID, [Action], AccessMode, ChangedFieldsJson, ReasonCode)
    VALUES
      (@ActorEmail, @EntityType, @EntityID, @Action, @AccessMode, @ChangedFieldsJson, @ReasonCode);`);
}
