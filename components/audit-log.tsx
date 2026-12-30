"use client";

import { useEffect, useState } from "react";
import { CircleAlert, Database, History, RefreshCw } from "lucide-react";
import type { DataAccessMode } from "@/lib/db/types";
import type { AuditEvent } from "@/lib/audit/types";

type ApiResult = { events?: AuditEvent[]; error?: string; mode?: string; source?: string };
const actionText: Record<AuditEvent["action"], string> = {
  "employee.created": "Employee created",
  "employee.updated": "Employee updated",
  "employee.status_changed": "Employee status changed",
  "employee.deactivated": "Employee deactivated",
  "user.created": "Account created",
  "user.updated": "Account updated",
  "user.deactivated": "Account deactivated",
  "employee.purged": "Employee permanently purged",
  "user.purged": "Account permanently purged",
  "user.provisioned": "Account provisioned",
};

function dateText(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(date) + " UTC";
}

export function AuditLog() {
  const [mode, setMode] = useState<DataAccessMode>("procedures");
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [source, setSource] = useState<"demo" | "sqlserver">("demo");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = window.localStorage.getItem("staffsql-access-mode");
    if (saved === "inline" || saved === "procedures") setMode(saved);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("staffsql-access-mode", mode);
    void loadEvents(mode);
  }, [mode]);

  async function loadEvents(selectedMode: DataAccessMode) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/audit?mode=${selectedMode}`, { cache: "no-store" });
      const payload = await response.json() as ApiResult;
      if (!response.ok) throw new Error(payload.error ?? "Audit history is unavailable.");
      setEvents(payload.events ?? []);
      setSource(payload.source === "sqlserver" ? "sqlserver" : "demo");
    } catch (requestError) {
      setEvents([]);
      setError(requestError instanceof Error ? requestError.message : "Audit history is unavailable.");
    } finally {
      setLoading(false);
    }
  }

  return <>
    <header className="topbar">
      <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>Audit log</strong></div>
      <div className="topbar-right"><span className="topbar-date">CHANGE HISTORY</span><span className="topbar-divider" /><span className="topbar-action"><span className={`source-indicator ${source}`} />{source === "demo" ? "Demo audit" : "SQL Server audit"}</span></div>
    </header>

    <div className="page-heading">
      <div><div className="eyebrow">Operations record <span className="source-tag">LATEST 100</span></div><h1>Audit log</h1><p className="page-subtitle">Who changed which records, when, and through which SQL access path.</p></div>
      <div className="page-heading-actions">
        <div className="mode-switch" role="group" aria-label="SQL access mode">
          <button className={`mode-option ${mode === "procedures" ? "selected" : ""}`} aria-pressed={mode === "procedures"} onClick={() => setMode("procedures")}><Database size={12} />SSMS</button>
          <button className={`mode-option ${mode === "inline" ? "selected" : ""}`} aria-pressed={mode === "inline"} onClick={() => setMode("inline")} aria-label="Next.js inline SQL">Next.js SQL</button>
        </div>
        <button className="button" onClick={() => void loadEvents(mode)} disabled={loading}><RefreshCw size={13} />{loading ? "Refreshing…" : "Refresh"}</button>
      </div>
    </div>

    {source === "demo" && <div className="notice"><History size={15} /><span><strong>Fictional demo history.</strong> These events live only in this server process and reset with demo state. Configure SQL Server to keep durable application audit rows.</span><a href="/sql#connection">Setup guide</a></div>}
    <div className="notice"><CircleAlert size={15} /><span>This is an application audit trail, not a tamper-proof SQL Server Audit. Direct SSMS/DBA changes outside the app are not included. Passwords, hashes, credentials, SQL text, and field values are never recorded.</span></div>
    {error && <div className="error-banner" role="alert"><CircleAlert size={14} />{error}</div>}

    <section className="panel employees-panel">
      <div className="employees-head"><div className="employees-title"><h2>Recent changes</h2><span className="count-badge">{events.length} {events.length === 1 ? "event" : "events"}</span></div></div>
      <div className="table-scroll"><table className="employee-table audit-table">
        <thead><tr><th scope="col">When (UTC)</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Record</th><th scope="col">Access</th><th scope="col">Fields</th></tr></thead>
        <tbody>
          {loading ? <tr><td colSpan={6}><div className="loading-note">Loading audit events…</div></td></tr> : events.length === 0 ? <tr><td colSpan={6}><div className="empty-note"><strong>No application changes yet</strong>Employee and account mutations will appear here.</div></td></tr> : events.map((event) => <tr key={event.id}>
            <td className="date-cell">{dateText(event.occurredAtUtc)}</td>
            <td>{event.actorEmail}</td>
            <td>{actionText[event.action] ?? event.action}</td>
            <td>{event.entityType === "employee" ? "Employee" : "Account"} #{event.entityId}</td>
            <td><span className="source-tag">{event.accessMode === "procedures" ? "SSMS" : event.accessMode === "inline" ? "INLINE" : "DEMO"}</span></td>
            <td>{event.changedFields.length ? event.changedFields.join(", ") : "—"}{event.reasonCode ? ` · ${event.reasonCode}` : ""}</td>
          </tr>)}
        </tbody>
      </table></div>
      <div className="table-footer"><span>Application-recorded events only</span><span className="footer-note"><History size={12} />{source === "demo" ? "Volatile demo process" : "SQL Server storage"}</span></div>
    </section>

    <MySqlAuditPanel />
  </>;
}

type MySqlAuditEntry = {
  AuditId: number;
  Action: string;
  SqlText: string;
  Status: string;
  RowCount: number;
  DurationMs: number;
  ExecutedAtUTC: string;
};

function MySqlAuditPanel() {
  const [entries, setEntries] = useState<MySqlAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/mysql/execute")
      .then((r) => r.json())
      .then((data) => setEntries(Array.isArray(data.entries) ? data.entries : []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="panel employees-panel" style={{ marginTop: "1.25rem" }}>
      <div className="employees-head">
        <div className="employees-title">
          <h2>MySQL Query Audit</h2>
          <span className="count-badge">{entries.length} {entries.length === 1 ? "query" : "queries"}</span>
        </div>
      </div>
      <div className="table-scroll">
        <table className="employee-table audit-table">
          <thead>
            <tr>
              <th scope="col">When (UTC)</th>
              <th scope="col">Action</th>
              <th scope="col">SQL</th>
              <th scope="col">Status</th>
              <th scope="col">Rows</th>
              <th scope="col">Duration</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6}><div className="loading-note">Loading MySQL audit log…</div></td></tr>
            ) : entries.length === 0 ? (
              <tr><td colSpan={6}><div className="empty-note"><strong>No MySQL queries logged yet</strong>Run a query in MySQL Lab to record it here.</div></td></tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.AuditId}>
                  <td className="date-cell">{String(entry.ExecutedAtUTC).replace("T", " ").slice(0, 19)}</td>
                  <td><span className="source-tag">{entry.Action}</span></td>
                  <td style={{ fontFamily: "monospace", fontSize: "0.82rem", maxWidth: "420px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{entry.SqlText}</td>
                  <td>{entry.Status}</td>
                  <td>{entry.RowCount}</td>
                  <td>{entry.DurationMs} ms</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer"><span>MySQL Lab executions</span><span className="footer-note"><Database size={12} />MySQL 8.0 (vpndb)</span></div>
    </section>
  );
}
