"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Archive, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";

type DataMode = "demo" | "sqlserver" | "incomplete";
type SeedState = "disabled" | "incomplete" | "pending" | "applied" | "unavailable";
type SettingsStatus = {
  dataMode: DataMode;
  databaseState: "missing" | "partial" | "ready";
  studio: { state: "disabled" | "incomplete" | "ready"; missingKeys?: string[] };
  seed: { state: SeedState; version?: number; insertedDepartments?: number; insertedEmployees?: number; skippedEmployees?: number };
  nativeBackup: { state: "unavailable"; adminRoleConfigured: boolean; hostHelperConfigured: boolean; reason: string };
  warning: string;
};

export function SettingsPanel() {
  const [status, setStatus] = useState<SettingsStatus | null>(null);
  const [error, setError] = useState("");

  async function refreshStatus() {
    try {
      const response = await fetch("/api/settings/status", { cache: "no-store" });
      const result = await response.json() as SettingsStatus & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Settings status could not be loaded.");
      setStatus(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Settings status could not be loaded.");
    }
  }

  useEffect(() => { void refreshStatus(); }, []);

  const dataMode = status?.dataMode ?? "incomplete";
  const studioStatus = !status ? "Loading" : status.studio.state === "ready" ? "Enabled · separate training identity ready" : status.studio.state === "incomplete" ? `Incomplete · missing ${status.studio.missingKeys?.join(", ") || "settings"}` : "Disabled";
  const seedStatus = !status ? "Loading" : status.seed.state === "applied" ? `Version ${status.seed.version} · ${status.seed.insertedEmployees ?? 0} employee rows inserted · ${status.seed.skippedEmployees ?? 0} existing email conflicts skipped` : status.seed.state === "pending" ? "Pending · runs automatically after the selected SQL schema is ready" : status.seed.state === "incomplete" ? "Waiting for SQL Studio credentials" : status.seed.state === "unavailable" ? "Unavailable · check the SQL Server connection and setup" : "Disabled";

  return <>
    <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>Settings</strong></div><div className="topbar-right"><span className="topbar-date">DATABASE OPERATIONS</span><span className="topbar-divider" /><button className="topbar-action settings-refresh" onClick={() => void refreshStatus()}><RefreshCw size={13} />Refresh</button></div></header>
    <div className="page-heading"><div><div className="eyebrow">Workspace controls <span className="source-tag">SETTINGS</span></div><h1>Settings</h1><p className="page-subtitle">Check the data source, teaching identity and seed status.</p></div></div>
    <section className="panel settings-status-panel">
      <div className="panel-header"><div className="panel-title"><h2><ShieldCheck size={16} /> Database mode</h2><span className="mini-label">SERVER-SIDE CONFIGURATION</span></div><span className={`status-pill ${dataMode === "sqlserver" ? "status-active" : "status-inactive"}`}><span className="status-dot" />{dataMode === "sqlserver" ? "SQL Server" : dataMode === "demo" ? "Fictional demo" : "Incomplete"}</span></div>
      <div className="settings-status-grid">
        <div><span className="mini-label">ACTIVE DATA SOURCE</span><strong>{dataMode === "sqlserver" ? "Configured SQL Server" : dataMode === "demo" ? "Volatile in-memory fictional data" : "SQL configuration incomplete"}</strong></div>
        <div><span className="mini-label">TEACHING SQL IDENTITY</span><strong>{studioStatus}</strong></div>
        <div><span className="mini-label">DEMO SEED SYNC</span><strong>{seedStatus}</strong></div>
      </div>
      <p className="security-caption">Settings never displays SQL environment values. SQL Studio and seed operations use a separate server-side identity; leave it disabled unless using an isolated non-production teaching database.</p>
    </section>

    <section className="panel native-backup-panel" aria-labelledby="native-backup-title">
      <div className="panel-header">
        <div className="panel-title"><h2 id="native-backup-title"><Archive size={16} /> Admin database backups</h2><span className="mini-label">NATIVE SQL SERVER · FULL DATABASE</span></div>
        <span className="status-pill status-inactive"><span className="status-dot" />Unavailable</span>
      </div>
      <div className="native-backup-body">
        <p className="native-backup-description">Create versioned SQL Server <code>.bak</code> restore points and restore a selected version for the training environment.</p>
        <div className="native-backup-readiness" aria-live="polite">
          <div><span className="mini-label">TRAINING SQL TARGET</span><strong>{!status ? "Loading" : status.databaseState === "ready" ? "Connected · helper required" : status.databaseState === "partial" ? "SQL settings incomplete" : "No SQL Server configured"}</strong></div>
          <div><span className="mini-label">ADMINISTRATOR ROLE</span><strong>{status?.nativeBackup.adminRoleConfigured ? "Configured" : "Not configured"}</strong></div>
          <div><span className="mini-label">HOST BACKUP HELPER</span><strong>{status?.nativeBackup.hostHelperConfigured ? "Connected" : "Not connected"}</strong></div>
        </div>
        <div className="native-backup-workspace">
          <div className="native-backup-empty">
            <Archive size={18} aria-hidden="true" />
            <strong>No approved .bak versions</strong>
            <span>Version history will appear here when a protected SQL Server helper is connected.</span>
          </div>
          <div className="native-backup-actions">
            <button className="button button-primary" type="button" disabled title="Administrator authorization and the host backup helper are not configured."><Archive size={13} />Create .bak version</button>
            <label htmlFor="native-backup-version">Restore point</label>
            <select id="native-backup-version" className="settings-input" disabled aria-describedby="native-backup-version-help">
              <option>No approved versions available</option>
            </select>
            <p id="native-backup-version-help" className="native-backup-help">No backup files or server paths are accepted from the browser.</p>
            <button className="button settings-restore-button" type="button" disabled title="No approved backup version is available."><RotateCcw size={13} />Restore selected version</button>
          </div>
        </div>
        <div className="native-backup-warning" role="note"><AlertTriangle size={15} aria-hidden="true" /><p><strong>Full-database replacement.</strong> Restoring a <code>.bak</code> replaces training data, schema, procedures, and database users, and disconnects active sessions. SQL Server instance-level logins are not included. Use only a disposable training database.</p></div>
        <p className="native-backup-reason">{status?.nativeBackup.reason ?? "Checking backup service readiness…"} The SQLCMD examples are DBA-run guidance; they do not enable dashboard operations.</p>
      </div>
    </section>

    {error && <p className="error-banner settings-message" role="alert">{error}</p>}
    <p className="settings-footer-note">StaffSQL is for teaching with fictional or disposable data. The production page does not inherit this project's temporary demo-memory store.</p>
  </>;
}
