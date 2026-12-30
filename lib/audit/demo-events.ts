import "server-only";
import { allowAuditFields, type AuditEvent, type NewAuditEvent } from "./types";

declare global {
  var __staffSqlDemoAuditEvents: AuditEvent[] | undefined;
  var __staffSqlDemoAuditNextId: number | undefined;
}

function eventStore(): AuditEvent[] {
  globalThis.__staffSqlDemoAuditEvents ??= [];
  globalThis.__staffSqlDemoAuditNextId ??= 1;
  return globalThis.__staffSqlDemoAuditEvents;
}

export function recordDemoAuditEvent(event: NewAuditEvent): void {
  const events = eventStore();
  const id = globalThis.__staffSqlDemoAuditNextId ?? 1;
  globalThis.__staffSqlDemoAuditNextId = id + 1;
  events.unshift({
    ...event,
    id,
    occurredAtUtc: new Date().toISOString(),
    accessMode: "demo",
    changedFields: allowAuditFields(event.changedFields),
    reasonCode: null,
  });
  if (events.length > 500) events.length = 500;
}

export function listDemoAuditEvents(): AuditEvent[] {
  return eventStore().slice(0, 100).map((event) => ({ ...event, changedFields: [...event.changedFields] }));
}
