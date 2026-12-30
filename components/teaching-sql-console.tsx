"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Play, RefreshCw, TerminalSquare } from "lucide-react";

type StudioState = "disabled" | "incomplete" | "ready";
type ResultSet = { columns: string[]; rowCount: number; truncated: boolean; rows: Array<Record<string, unknown>> };
type SettingsStatus = { databaseState: "missing" | "partial" | "ready"; studio: { state: StudioState; missingKeys?: string[] } };

const sampleBatch = "SELECT TOP (10) EmployeeID, FirstName, LastName, Email, JobTitle, Salary\nFROM Employee\nORDER BY EmployeeID;";

function displayValue(value: unknown): string {
  if (value === null) return "NULL";
  if (typeof value === "string") return value;
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function TeachingSqlConsole() {
  const [settings, setSettings] = useState<SettingsStatus | null>(null);
  const [query, setQuery] = useState(sampleBatch);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [resultSets, setResultSets] = useState<ResultSet[]>([]);
  const [rowsAffected, setRowsAffected] = useState<number[]>([]);
  const [durationMs, setDurationMs] = useState<number | null>(null);

  async function loadSettings() {
    try {
      const response = await fetch("/api/settings/status", { cache: "no-store" });
      if (!response.ok) throw new Error("SQL Studio configuration status is unavailable.");
      setSettings(await response.json() as SettingsStatus);
    } catch {
      setSettings(null);
    }
  }

  useEffect(() => { void loadSettings(); }, []);

  const canRun = settings?.databaseState === "ready" && settings.studio.state === "ready";

  async function executeBatch() {
    if (!canRun || running || !query.trim()) return;
    setRunning(true);
    setError("");
    setResultSets([]);
    setRowsAffected([]);
    setDurationMs(null);
    try {
      const response = await fetch("/api/sql-studio/execute", {
        method: "POST",
        headers: { "Content-Type": "text/plain; charset=utf-8" },
        body: query,
        cache: "no-store",
      });
      const result = await response.json() as { error?: string; resultSets?: ResultSet[]; rowsAffected?: number[]; durationMs?: number };
      if (!response.ok) throw new Error(result.error ?? "The SQL batch could not be run.");
      setResultSets(result.resultSets ?? []);
      setRowsAffected(result.rowsAffected ?? []);
      setDurationMs(result.durationMs ?? null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The SQL batch could not be run.");
    } finally {
      setRunning(false);
    }
  }

  const readiness = !settings
    ? "Checking the server-side training connection…"
    : settings.databaseState === "missing"
      ? "The tab is in fictional demo mode. No SQL Server is connected yet, so to execute SQL Queries go to the MySQL Lab. tab."
      : settings.databaseState === "partial"
        ? "SQL Server configuration is incomplete. Complete the server-side database settings first."
        : settings.studio.state === "disabled"
          ? "The separate SQL Studio teaching identity is disabled. Enable it in the server environment to run batches."
          : settings.studio.state === "incomplete"
            ? "The separate SQL Studio teaching identity is missing required server-side settings."
            : "Connected to the configured training database through the separate SQL Studio identity.";

  return <section className="panel teaching-console" aria-labelledby="teaching-sql-title">
    <div className="panel-header">
      <div className="panel-title"><h2 id="teaching-sql-title"><TerminalSquare size={16} /> Teaching SQL console</h2><span className="mini-label">T-SQL · SERVER-SIDE</span></div>
      <button className="button button-quiet" onClick={() => void loadSettings()}><RefreshCw size={13} />Refresh status</button>
    </div>
    <div className="teaching-console-body">
      <p className={`teaching-console-status ${canRun ? "ready" : ""}`} role="status">{readiness}</p>
      <div className="teaching-console-warning"><AlertTriangle size={15} /><span><strong>Training database only.</strong> This console runs the full SQL batch as the configured SQL Studio identity, including writes, updates, deletes, DDL and multiple statements. A destructive or erroneous statement can permanently change the connected database. Do not connect this feature to production or real HR data. `GO` is an SSMS batch separator, not a T-SQL command; submit statements without `GO`.</span></div>
      <label className="teaching-query-label" htmlFor="teaching-sql-editor">T-SQL batch</label>
      <textarea id="teaching-sql-editor" className="teaching-sql-editor" value={query} onChange={(event) => setQuery(event.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-describedby="teaching-sql-limits" />
      <div className="teaching-console-actions">
        <span id="teaching-sql-limits" className="teaching-console-limits">One batch · up to 64 KiB · 30-second timeout · displays at most 500 rows per result set</span>
        <button className="button button-primary" onClick={() => void executeBatch()} disabled={!canRun || running || !query.trim()}><Play size={13} />{running ? "Running…" : "Run batch"}</button>
      </div>
      {error && <p className="error-banner" role="alert">{error}</p>}
      {durationMs !== null && <p className="teaching-result-summary" role="status">Completed in {durationMs} ms. Rows affected: {rowsAffected.length ? rowsAffected.join(", ") : "none reported"}.</p>}
      {resultSets.map((set, setIndex) => <div className="teaching-result-set" key={`set-${setIndex}`}>
        <div className="teaching-result-heading">Result set {setIndex + 1} · {set.rowCount} row{set.rowCount === 1 ? "" : "s"}{set.truncated ? " · first 500 shown" : ""}</div>
        {set.columns.length ? <div className="teaching-result-scroll"><table className="teaching-result-table"><thead><tr>{set.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{set.rows.map((row, rowIndex) => <tr key={`row-${rowIndex}`}>{set.columns.map((column) => <td key={column}>{displayValue(row[column])}</td>)}</tr>)}</tbody></table></div> : <p className="teaching-console-limits">This statement returned no tabular rows.</p>}
      </div>)}
    </div>
  </section>;
}
