"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, ChevronRight, Clipboard, Code2, Database, ExternalLink, Info, LockKeyhole, Search, ShieldCheck } from "lucide-react";
import { sqlCategories, sqlExamples, type SqlCategory } from "@/lib/sql-catalog";
import type { DataAccessMode } from "@/lib/db/types";
import { DatabaseConnectionStatus } from "@/components/database-connection-status";
import { TeachingSqlConsole } from "@/components/teaching-sql-console";
import { SqlExercises } from "@/components/sql-exercises";
import { LearningPath } from "@/components/learning-path";
import { DemoQueryLab } from "@/components/demo-query-lab";
import { useLanguage } from "@/components/language-provider";

export function SqlStudio() {
  const { t } = useLanguage();
  const [category, setCategory] = useState<SqlCategory | "All examples">("All examples");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("select");
  const [mode, setMode] = useState<DataAccessMode>("procedures");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("staffsql-access-mode");
    if (saved === "inline" || saved === "procedures") setMode(saved);
  }, []);

  useEffect(() => { window.localStorage.setItem("staffsql-access-mode", mode); }, [mode]);

  const visibleExamples = useMemo(() => sqlExamples.filter((example) => {
    const matchesCategory = category === "All examples" || example.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || `${example.title} ${example.description} ${example.category} ${example.code}`.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  }), [category, search]);
  const selected = visibleExamples.find((example) => example.id === selectedId) ?? visibleExamples[0];

  function chooseCategory(value: SqlCategory | "All examples") {
    setCategory(value);
    const first = sqlExamples.find((example) => value === "All examples" || example.category === value);
    if (first) setSelectedId(first.id);
  }

  async function copyCode() {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return <>
    <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>SQL Studio</strong></div><div className="topbar-right"><span className="topbar-date">SQL SERVER REFERENCE</span><span className="topbar-divider" /><span className="topbar-action"><span className="source-indicator connected" />Examples are read-only</span></div></header>
    <div className="page-heading">
      <div><div className="eyebrow">{t("patternsPractice")} <span className="source-tag">{t("sqlServerTsql")}</span></div><h1>{t("sqlStudioTitle")}</h1><p className="page-subtitle">{t("sqlStudioSubtitle")}</p></div>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        {selected && (
          <Link className="button" href={`/mysql?sql=${encodeURIComponent(selected.code)}`}>
            <Database size={13} />Run in MySQL Lab <ExternalLink size={12} />
          </Link>
        )}
        <a className="button" href={`/api/setup-script?mode=${mode}`}><Database size={13} />Download {mode === "procedures" ? "SSMS" : "inline"} setup <ExternalLink size={12} /></a>
      </div>
    </div>

      <section className="panel access-panel">
      <div className="access-panel-head"><h2>{t("chooseWhere")}</h2><span className="access-pill"><ShieldCheck size={12} /> {t("serverSideOnly")}</span></div>
      <div className="access-grid">
        <button className={`access-card ${mode === "procedures" ? "active" : ""}`} onClick={() => setMode("procedures")} aria-pressed={mode === "procedures"}>
          <span className="access-icon"><Database size={14} /></span><span><h3>{t("storedProcedures")}</h3><p>{t("storedProceduresDescription")}</p><span className="access-tag">{mode === "procedures" ? t("selectedExecute") : t("databaseOwned")}</span></span>
        </button>
        <button className={`access-card ${mode === "inline" ? "active" : ""}`} onClick={() => setMode("inline")} aria-pressed={mode === "inline"}>
          <span className="access-icon"><Code2 size={14} /></span><span><h3>{t("parameterizedSql")}</h3><p>{t("parameterizedSqlDescription")}</p><span className="access-tag">{mode === "inline" ? t("selectedParameters") : t("applicationOwned")}</span></span>
        </button>
      </div>
    </section>

    <LearningPath />
    <DemoQueryLab />
    <DatabaseConnectionStatus mode={mode} />
    <TeachingSqlConsole />
    <SqlExercises />

      <div className="studio-layout" id="reference-library">
      <aside className="studio-sidebar">
          <label className="studio-search"><Search size={13} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("findPattern")} aria-label={t("referenceLibrary")} /></label>
        <div className="sql-rail">
          <div className="sql-rail-title">{t("referenceLibrary")}</div>
          <button className={`sql-category ${category === "All examples" ? "active" : ""}`} onClick={() => chooseCategory("All examples")}><span>{t("allExamples")}</span><span className="sql-count">{sqlExamples.length}</span></button>
          {sqlCategories.map((item) => <button key={item} className={`sql-category ${category === item ? "active" : ""}`} onClick={() => chooseCategory(item)}><span>{item}</span><span className="sql-count">{sqlExamples.filter((example) => example.category === item).length}</span></button>)}
        </div>
        <div className="sql-results">{visibleExamples.map((example) => <button key={example.id} className={`sql-result ${selected?.id === example.id ? "active" : ""}`} onClick={() => setSelectedId(example.id)}><strong>{example.title}</strong><span className="sql-result-tag">{example.level ? `${example.category} · ${example.level}` : example.category}</span><p>{example.description}</p></button>)}{visibleExamples.length === 0 && <div className="empty-note"><strong>No examples found</strong>Try another term.</div>}</div>
      </aside>

      <div className="studio-main">
        {selected ? <article className="sql-detail">
          <div className="sql-detail-head"><div><div className="mini-label">{selected.category} · {selected.level ?? "Reference"} · {t("sqlServerTsql")}</div><h2>{selected.title}</h2><p>{selected.description}</p></div><button className="button copy-button-light" onClick={() => void copyCode()}><Clipboard size={12} />{copied ? t("copied") : t("copy")}</button></div>
          <div className="code-frame"><div className="code-meta"><span>{t("sqlServerTsql")}</span><button className="button copy-button" onClick={() => void copyCode()}>{copied ? <Check size={12} /> : <Clipboard size={12} />}{copied ? t("copied") : t("copyCode")}</button></div><pre className="code-block"><code>{selected.code}</code></pre></div>
          <div className="sql-note"><Info size={14} /><span><strong>{t("practiceNote")}</strong> {selected.note}</span></div>
        </article> : <div className="panel empty-note">Choose a category or search for a SQL pattern.</div>}

        <div className="sql-guide"><BookOpen size={15} /><div><h3>{t("howToRead")}</h3><p>Examples target SQL Server and the <code>dbo.Employee</code> / <code>dbo.Department</code> schema in the downloadable SSMS script. Examples that mention <code>practice.*</code> objects need the optional <a href="/api/setup-script?mode=practice">{t("optionalPractice")}</a>. Snippets with <code>@parameters</code> are templates and are not executed by the reference library. Use the teaching console below only with a dedicated non-production SQL Studio identity.</p></div></div>

        <section className="panel connection-panel" id="connection">
          <div className="panel-header"><div className="panel-title"><h2>{t("connectSqlServer")}</h2><span className="mini-label">{t("serverEnvironment")}</span></div><LockKeyhole size={14} className="muted-icon" /></div>
          <div className="connection-body">
            <p>Run the selected setup alternative in SSMS, provision the first account with the included operator utility, then set these values in the Next.js server environment. The app uses TLS encryption and certificate verification; database passwords never enter browser code.</p>
            <pre className="env-block"><code>{`SQL_SERVER=your-sql-server-host\nSQL_PORT=1433\nSQL_DATABASE=your-database\nSQL_USER=staffsql_app\nSQL_PASSWORD=use-a-secret-manager\nSTAFFSQL_SESSION_SECRET=32+ random bytes\nSQL_ACCESS_MODE=${mode}`}</code></pre>
            <div className="connection-steps"><span><b>01</b> Run <code>{mode === "procedures" ? "sql/setup.sql" : "sql/setup-inline.sql"}</code> in SSMS</span><ChevronRight size={12} /><span><b>02</b> Run <code>pnpm provision:user</code> on an operator terminal</span><ChevronRight size={12} /><span><b>03</b> Set server-only environment variables</span></div>
            <p className="security-caption"><ShieldCheck size={13} /> Account sign-in is database-backed, has no self-registration, and locks repeated failures. Restrict the runtime SQL identity to exact procedure execution or table operations; there is no role-based HR authorization in this sample.</p>
          </div>
        </section>
      </div>
    </div>
  </>;
}
