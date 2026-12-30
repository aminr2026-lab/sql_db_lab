"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CircleAlert, Database, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import type { DataAccessMode } from "@/lib/db/types";

type StudioState = "disabled" | "incomplete" | "ready";
type SeedState = "disabled" | "incomplete" | "pending" | "applied" | "unavailable";
type DatabaseStatus = {
  state: "not_configured" | "incomplete" | "unreachable" | "connected";
  missingKeys: string[];
  sessionSecretReady: boolean;
  schemaReady?: boolean;
  missingObjects?: string[];
  diagnosticCode?: string;
  studio?: { state: StudioState; missingKeys?: string[] };
  seed?: { state: SeedState; version?: number; insertedDepartments?: number; insertedEmployees?: number; skippedEmployees?: number };
};

const variableHelp: Record<string, string> = {
  SQL_SERVER: "SQL Server host name; keep its value server-side.",
  SQL_PORT: "Optional TCP port; defaults to 1433.",
  SQL_DATABASE: "Non-production tutorial database name.",
  SQL_USER: "Least-privilege SQL application account.",
  SQL_PASSWORD: "Password for that SQL application account.",
  SQL_STUDIO_ENABLED: "Set true only to enable the separate teaching and seed account.",
  SQL_STUDIO_USER: "Separate non-production SQL Studio training identity.",
  SQL_STUDIO_PASSWORD: "Password for the separate SQL Studio identity.",
  STAFFSQL_SESSION_SECRET: "At least 32 random bytes for signed login sessions.",
};

export function DatabaseConnectionStatus({ mode }: { mode: DataAccessMode }) {
  const [status, setStatus] = useState<DatabaseStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [seedSyncing, setSeedSyncing] = useState(false);
  const [seedError, setSeedError] = useState("");
  const [error, setError] = useState("");
  const seedAttempted = useRef(false);

  async function checkConnection(selectedMode: DataAccessMode) {
    setChecking(true);
    setError("");
    setSeedError("");
    seedAttempted.current = false;
    try {
      const response = await fetch(`/api/database-status?mode=${selectedMode}`, { cache: "no-store" });
      const result = await response.json() as DatabaseStatus & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "The connection status could not be checked.");
      setStatus(result);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The connection status could not be checked.");
    } finally {
      setChecking(false);
    }
  }

  const runSeedSync = useCallback(async (selectedMode: DataAccessMode) => {
    setSeedSyncing(true);
    setSeedError("");
    try {
      const response = await fetch("/api/database-seed-sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: selectedMode }), cache: "no-store" });
      const result = await response.json() as { state?: "applied"; version?: number; insertedDepartments?: number; insertedEmployees?: number; skippedEmployees?: number; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Automatic seed synchronization did not complete.");
      setStatus((current) => current ? { ...current, seed: { state: "applied", version: result.version, insertedDepartments: result.insertedDepartments, insertedEmployees: result.insertedEmployees, skippedEmployees: result.skippedEmployees } } : current);
    } catch (requestError) {
      setSeedError(requestError instanceof Error ? requestError.message : "Automatic seed synchronization did not complete.");
    } finally {
      setSeedSyncing(false);
    }
  }, []);

  useEffect(() => { void checkConnection(mode); }, [mode]);

  useEffect(() => {
    if (status?.state === "connected" && status.schemaReady && status.studio?.state === "ready" && status.seed?.state === "pending" && !seedAttempted.current) {
      seedAttempted.current = true;
      void runSeedSync(mode);
    }
  }, [mode, runSeedSync, status?.state, status?.schemaReady, status?.studio?.state, status?.seed?.state]);

  const connected = status?.state === "connected";
  const variables = status?.state === "incomplete"
    ? status.missingKeys
    : status?.state === "not_configured"
      ? ["SQL_SERVER", "SQL_DATABASE", "SQL_USER", "SQL_PASSWORD"]
      : [];
  const label = checking ? "Checking connection"
    : !status ? "Status unavailable"
      : status.state === "not_configured" ? "Not configured"
        : status.state === "incomplete" ? "Configuration incomplete"
          : status.state === "unreachable" ? "SQL Server unreachable"
            : status.schemaReady ? "Connected · schema ready" : "Connected · setup needed";

  return <section className="panel connection-panel db-connection-card" aria-labelledby="db-connection-title">
    <div className="panel-header">
      <div className="panel-title"><h2 id="db-connection-title">SQL Server connectivity</h2><span className="mini-label">SERVER-SIDE TEST</span></div>
      <span className={`status-pill ${checking ? "status-leave" : connected && status?.schemaReady ? "status-active" : "status-inactive"}`}><span className="status-dot" />{label}</span>
    </div>
    <div className="connection-body">
      {checking ? <p><LoaderCircle size={14} className="connection-spinner" /> Testing the SQL Server connection securely…</p>
        : status?.state === "connected" ? <p><Check size={14} /> SQL Server accepted a server-side connectivity test. {status.schemaReady ? "The expected tutorial objects are present." : "The database is reachable, but the selected tutorial setup is incomplete."}</p>
          : status?.state === "unreachable" ? <p><CircleAlert size={14} /> The server-side test failed ({status.diagnosticCode ?? "CONNECTION_ERROR"}). Check the environment values, server availability, firewall, and TLS certificate.</p>
            : status?.state === "incomplete" ? <p><CircleAlert size={14} /> Required server-side environment variables are missing. Add the listed keys to the application process environment.</p>
              : status?.state === "not_configured" ? <p><Database size={14} /> No SQL Server settings are configured. StaffSQL is using fictional, process-memory demo data; changes are lost when the server process restarts.</p>
                : <p>{error || "The status check could not be completed."}</p>}
      {status?.state === "connected" && !status.sessionSecretReady && <p className="security-caption"><ShieldCheck size={13} /> Database connectivity works, but live sign-in also needs <code>STAFFSQL_SESSION_SECRET</code> with at least 32 random bytes.</p>}
      {status?.state === "connected" && status.missingObjects && status.missingObjects.length > 0 && <p className="security-caption">Missing tutorial objects: {status.missingObjects.join(", ")}. Run the selected SQL Server setup script in SSMS.</p>}
      {status?.state === "connected" && status.seed && <div className="seed-sync-status" role="status">
        <strong>Fictional seed synchronization:</strong> {seedSyncing ? "checking and inserting only missing demo rows…" : status.seed.state === "applied" ? `version ${status.seed.version ?? 1} applied; ${status.seed.insertedEmployees ?? 0} employee row(s) inserted and ${status.seed.skippedEmployees ?? 0} existing email conflict(s) skipped. Existing rows are never overwritten or deleted.` : status.seed.state === "pending" && status.studio?.state === "ready" ? "pending; the app will insert missing fictional department and employee rows after the setup schema check." : status.seed.state === "pending" ? "pending; enable and configure the separate SQL Studio identity to synchronize the demo rows." : status.seed.state === "incomplete" ? "waiting for SQL Studio server-side credentials." : status.seed.state === "unavailable" ? "status unavailable; check the separate SQL Studio connection." : "disabled; the current environment is unchanged."}
        {seedError && <p className="modal-error" role="alert">{seedError}</p>}
        {status.seed.state === "pending" && status.studio?.state === "ready" && !seedSyncing && <button className="button button-quiet" onClick={() => { seedAttempted.current = true; void runSeedSync(mode); }}><RefreshCw size={13} />Retry seed sync</button>}
      </div>}
      {(variables.length > 0 || status?.state === "unreachable") && <details className="env-checklist" open>
        <summary>Open SQL Server environment-variable checklist</summary>
        <p>For local development, put these server-side values in an ignored <code>.env.local</code> file and restart the app. For deployment, set them in the host's protected server environment. This page never accepts or displays the values.</p>
        <ul>{(variables.length ? variables : ["SQL_SERVER", "SQL_DATABASE", "SQL_USER", "SQL_PASSWORD"]).map((key) => <li key={key}><code>{key}</code><span>{variableHelp[key] ?? "Server-side SQL Server setting."}</span></li>)}
          {status?.studio?.state !== "disabled" && ["SQL_STUDIO_ENABLED", ...(status?.studio?.missingKeys ?? ["SQL_STUDIO_USER", "SQL_STUDIO_PASSWORD"])].map((key) => <li key={key}><code>{key}</code><span>{variableHelp[key] ?? "Server-side SQL Studio setting."}</span></li>)}
          {status?.state !== "incomplete" && <li><code>SQL_PORT</code><span>{variableHelp.SQL_PORT}</span></li>}
          <li><code>STAFFSQL_SESSION_SECRET</code><span>{variableHelp.STAFFSQL_SESSION_SECRET}</span></li>
        </ul>
        <p>Never paste SQL credentials into this website, browser storage, source files, or chat.</p>
      </details>}
      {error && <p className="modal-error" role="alert">{error}</p>}
      <div className="connection-status-actions">
        <button className="button" onClick={() => void checkConnection(mode)} disabled={checking}><RefreshCw size={13} />{checking ? "Checking…" : "Test connection"}</button>
        <a href="#connection" className="button button-quiet">Environment setup guide</a>
      </div>
      <p className="security-caption">The test runs a fixed <code>SELECT 1</code> and checks expected schema objects. The optional seed sync is idempotent and inserts only missing fictional rows through the separate training identity. It never displays or logs raw credentials.</p>
    </div>
  </section>;
}
