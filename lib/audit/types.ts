export type AuditEntityType = "employee" | "user";
export type AuditAccessMode = "demo" | "procedures" | "inline";
export type AuditAction =
  | "employee.created"
  | "employee.updated"
  | "employee.status_changed"
  | "employee.deactivated"
  | "user.created"
  | "user.updated"
  | "user.deactivated"
  | "employee.purged"
  | "user.purged"
  | "user.provisioned";

export type AuditEvent = {
  id: number;
  occurredAtUtc: string;
  actorEmail: string;
  entityType: AuditEntityType;
  entityId: number;
  action: AuditAction;
  accessMode: AuditAccessMode;
  changedFields: string[];
  reasonCode: string | null;
};

export type NewAuditEvent = Omit<AuditEvent, "id" | "occurredAtUtc">;

const allowedFields = new Set([
  "firstName",
  "lastName",
  "email",
  "departmentId",
  "title",
  "salary",
  "hireDate",
  "status",
  "isActive",
  "passwordReset",
  "record",
]);

export function allowAuditFields(fields: readonly string[]): string[] {
  return [...new Set(fields.filter((field) => allowedFields.has(field)))].slice(0, 12);
}
