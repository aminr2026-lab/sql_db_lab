"use client";

import { useEffect, useState } from "react";
import { Database, Play, Printer, RotateCcw } from "lucide-react";

const SAMPLE_QUERIES = [
  {
    label: "All Employees + Department",
    sql: `SELECT e.EmployeeId, e.FirstName, e.LastName, e.JobTitle, e.Salary, e.Status
FROM Employee e
JOIN Department d ON e.DepartmentId = d.DepartmentId
ORDER BY e.Salary DESC;`,
  },
  {
    label: "Department Headcount & Avg Salary",
    sql: `SELECT COUNT(e.EmployeeId) AS Headcount, ROUND(AVG(e.Salary), 2) AS AvgSalary
FROM Department d
LEFT JOIN Employee e ON d.DepartmentId = e.DepartmentId
GROUP BY d.DepartmentId
ORDER BY AvgSalary DESC;`,
  },
  {
    label: "All Departments",
    sql: `SELECT * FROM Department ORDER BY DepartmentId;`,
  },
  {
    label: "MySQL Version & Tables",
    sql: `SELECT VERSION() AS MySQLVersion, DATABASE() AS CurrentDatabase;`,
  },
];

type QueryResult = {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  affectedRows?: number;
  durationMs: number;
};

export function MySqlLab() {
  const [sql, setSql] = useState(SAMPLE_QUERIES[0].sql);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialSql = params.get("sql");
    if (initialSql && initialSql.trim()) {
      setSql(initialSql);
    }
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [host, setHost] = useState("");
  const [port, setPort] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [database, setDatabase] = useState("");
  const [useSsl, setUseSsl] = useState(false);

  async function runQuery() {
    setLoading(true);
    setError(null);
    try {
      const connection = host.trim() || port.trim() || username.trim() || password || database.trim() || useSsl
        ? { host: host.trim(), port: port.trim() || "3306", user: username.trim(), password, database: database.trim(), ssl: useSsl }
        : undefined;
      const res = await fetch("/api/mysql/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sql, connection }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Query failed.");
        setResult(null);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  function printReport() {
    if (!result || result.columns.length === 0) return;
    const esc = (v: unknown) =>
      String(v ?? "NULL")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    const dateStr = new Date().toLocaleString();
    const headerCells = result.columns.map((c) => `<th>${esc(c)}</th>`).join("");
    const bodyRows = result.rows
      .map(
        (row) =>
          `<tr>${result.columns
            .map((c) => `<td>${row[c] === null || row[c] === undefined ? "NULL" : esc(row[c])}</td>`)
            .join("")}</tr>`
      )
      .join("");
    const win = window.open("", "_blank", "width=960,height=720");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>MySQL Lab — Query Result Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #111827; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #4b5563; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #d1d5db; padding: 6px 8px; text-align: left; }
    th { background: #f3f4f6; font-weight: 600; }
    tr:nth-child(even) td { background: #f9fafb; }
  </style>
</head>
<body>
  <h1>MySQL Lab — Query Result Report</h1>
  <div class="meta">Date: ${esc(dateStr)} · ${result.rowCount} row(s) · ${result.durationMs} ms</div>
  <table>
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
    win.document.close();
  }

  return (
    <div className="stack-lg">
      <div className="card">
        <div className="card-header">
          <h3 style={{ margin: 0, fontSize: "0.95rem" }}>Connection Settings (optional)</h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", opacity: 0.75 }}>
            Leave blank to use server environment variables.
          </p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem", padding: "0.75rem 1rem 1rem" }}>
          <label className="field"><span>Host</span><input type="text" placeholder="db.example.com" value={host} onChange={(e) => setHost(e.target.value)} /></label>
          <label className="field"><span>Port</span><input type="number" placeholder="3306" value={port} onChange={(e) => setPort(e.target.value)} /></label>
          <label className="field"><span>Username</span><input type="text" placeholder="reader" value={username} onChange={(e) => setUsername(e.target.value)} /></label>
          <label className="field"><span>Password</span><input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          <label className="field"><span>Database Name</span><input type="text" placeholder="my_database" value={database} onChange={(e) => setDatabase(e.target.value)} /></label>
          <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", alignSelf: "end", paddingBottom: "0.45rem", fontSize: "0.9rem" }}>
            <input type="checkbox" checked={useSsl} onChange={(e) => setUseSsl(e.target.checked)} />
            <span>Use SSL</span>
          </label>
        </div>
      </div>
      <div className="card">
        <div className="card-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <Database size={18} />
            <div>
              <h2 style={{ margin: 0, fontSize: "1.05rem" }}>MySQL Query Lab</h2>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.75 }}>
                Run live SQL queries against the Docker MySQL 8.0 container (<code>vpndb</code>). Note: This website uses MySQL, so replace <code>TOP</code> with <code>LIMIT</code>.
              </p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {SAMPLE_QUERIES.map((q) => (
              <button
                key={q.label}
                type="button"
                className="btn btn-secondary"
                onClick={() => setSql(q.sql)}
                style={{ fontSize: "0.8rem", padding: "0.35rem 0.65rem" }}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ padding: "1rem" }}>
          <textarea
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                runQuery();
              }
            }}
            rows={7}
            spellCheck={false}
            style={{
              width: "100%",
              fontFamily: "monospace",
              fontSize: "0.9rem",
              padding: "0.75rem",
              borderRadius: "8px",
              border: "1px solid var(--border, #334155)",
              background: "#0f172a",
              color: "#f8fafc",
              resize: "vertical",
            }}
          />

          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.75rem" }}>
            <button type="button" className="btn btn-primary" onClick={runQuery} disabled={loading}>
              <Play size={15} />
              <span>{loading ? "Running..." : "Run Query (Ctrl+Enter)"}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSql(SAMPLE_QUERIES[0].sql);
                setError(null);
                setResult(null);
              }}
            >
              <RotateCcw size={15} />
              <span>Reset</span>
            </button>
          </div>

          {error && (
            <div
              style={{
                marginTop: "1rem",
                padding: "0.75rem 1rem",
                borderRadius: "8px",
                background: "rgba(239, 68, 68, 0.12)",
                border: "1px solid rgba(239, 68, 68, 0.4)",
                color: "#fca5a5",
                fontFamily: "monospace",
                fontSize: "0.85rem",
              }}
            >
              {error}
            </div>
          )}

          {result && (
            <div style={{ marginTop: "1rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", marginBottom: "0.5rem" }}>
                <div style={{ fontSize: "0.85rem", opacity: 0.8 }}>
                  {result.columns.length > 0
                    ? `${result.rowCount} row(s) returned in ${result.durationMs} ms`
                    : `Query OK (${result.affectedRows ?? 0} row(s) affected) in ${result.durationMs} ms`}
                </div>
                {result.columns.length > 0 && (
                  <button type="button" className="button button-quiet" onClick={printReport}>
                    <Printer size={14} /> Print Report
                  </button>
                )}
              </div>

              {result.columns.length > 0 && (
                <div style={{ overflowX: "auto", border: "1px solid var(--border, #334155)", borderRadius: "8px" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                    <thead>
                      <tr>
                        {result.columns.map((col) => (
                          <th
                            key={col}
                            style={{
                              textAlign: "left",
                              padding: "0.55rem 0.75rem",
                              borderBottom: "1px solid var(--border, #334155)",
                              background: "#0f172a",
                              color: "#f8fafc",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.map((row, idx) => (
                        <tr key={idx}>
                          {result.columns.map((col) => (
                            <td
                              key={col}
                              style={{
                                padding: "0.5rem 0.75rem",
                                borderBottom: "1px solid var(--border, #1e293b)",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {row[col] === null || row[col] === undefined ? "NULL" : String(row[col])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
