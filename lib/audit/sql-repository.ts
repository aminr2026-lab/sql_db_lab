import "server-only";
import { getSqlPool, sql } from "@/lib/db/sqlserver";
import type { DataAccessMode } from "@/lib/db/types";
import type { AuditAction, AuditEvent, AuditEntityType } from "./types";

function parseFields(value: unknown): string[] {
  try {
    const fields: unknown = JSON.parse(String(value ?? "[]"));
    return Array.isArray(fields) ? fields.filter((field): field is string => typeof field === "string") : [];
  } catch {
    return [];
  }
}

function mapAction(value: unknown, entityType: AuditEntityType): AuditAction {
  const action = String(value);
  if (action === "create") return entityType === "employee" ? "employee.created" : "user.created";
  if (action === "update") return entityType === "employee" ? "employee.updated" : "user.updated";
  if (action === "status_change") return "employee.status_changed";
  if (action === "deactivate") return entityType === "employee" ? "employee.deactivated" : "user.deactivated";
  if (action === "purge") return entityType === "employee" ? "employee.purged" : "user.purged";
  return "user.provisioned";
}

function mapEvent(row: Record<string, unknown>): AuditEvent {
  const occurred = row.OccurredAtUtc;
  const date = occurred instanceof Date ? occurred : new Date(String(occurred));
  const entityType = String(row.EntityType) as AuditEntityType;
  return {
    id: Number(row.AuditEventID),
    occurredAtUtc: Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString(),
    actorEmail: String(row.ActorEmail ?? "unknown actor"),
    entityType,
    entityId: Number(row.EntityID),
    action: mapAction(row.Action, entityType),
    accessMode: String(row.AccessMode) as AuditEvent["accessMode"],
    changedFields: parseFields(row.ChangedFieldsJson),
    reasonCode: row.ReasonCode == null ? null : String(row.ReasonCode),
  };
}

export async function listSqlAuditEvents(mode: DataAccessMode): Promise<AuditEvent[]> {
  const request = (await getSqlPool()).request().input("TopCount", sql.Int, 100);
  const result = mode === "procedures"
    ? await request.execute("dbo.AuditEvent_List")
    : await request.query(`
        SELECT TOP (@TopCount) AuditEventID, OccurredAtUtc, ActorEmail,
               EntityType, EntityID, [Action], AccessMode, ChangedFieldsJson, ReasonCode
        FROM dbo.AuditEvent
        ORDER BY AuditEventID DESC;`);
  return (result.recordset ?? []).map((row) => mapEvent(row as Record<string, unknown>));
}
