"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Code2, Database, LockKeyhole, ShieldCheck } from "lucide-react";
import type { DataAccessMode } from "@/lib/db/types";

export function LoginForm({ errorCode, setupRequired, next, defaultMode }: { errorCode: string; setupRequired: boolean; next: string; defaultMode: DataAccessMode }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<DataAccessMode>(defaultMode);
  const [error, setError] = useState(errorCode === "locked" ? "That account is temporarily locked. Try again later." : "");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("staffsql-access-mode");
    if (saved === "inline" || saved === "procedures") setMode(saved);
  }, []);

  function chooseMode(value: DataAccessMode) {
    setMode(value);
    window.localStorage.setItem("staffsql-access-mode", value);
  }

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, mode }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Sign-in could not be completed.");
      const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
      window.location.assign(target);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Sign-in could not be completed.");
      setSubmitting(false);
    }
  }

  return <main className="login-screen"><section className="login-card">
    <div className="login-brand"><span className="brand-mark"><span /><span /></span><span className="brand-word">STAFF<span>SQL</span><small>PEOPLE OPERATIONS</small></span></div>
    <div className="login-rule" />
    <div className="login-kicker"><LockKeyhole size={13} /> DATABASE ACCOUNT</div>
    <h1>Employee records,<br />behind a sign-in.</h1>
    <p className="login-description">Use an account provisioned by your system operator. There is no public self-registration.</p>
    {setupRequired ? <div className="login-alert"><ShieldCheck size={16} /><span>Live SQL access is locked. Configure all SQL Server values and <code>STAFFSQL_SESSION_SECRET</code> before enabling account sign-in.</span></div> : <form className="login-form" onSubmit={signIn}>
      {error && <p className="login-error" role="alert">{error}</p>}
      <label className="field"><span>Email</span><input id="login-email" name="email" type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" /></label>
      <label className="field"><span>Password</span><input id="login-password" name="password" type="password" autoComplete="current-password" required minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="12+ characters" /></label>
      <div className="login-mode-label"><span>AUTHENTICATION PATH</span><span>SQL stays server-side</span></div>
      <div className="login-mode-switch" role="group" aria-label="Authentication data-access mode"><button type="button" className={mode === "procedures" ? "selected" : ""} onClick={() => chooseMode("procedures")}><Database size={12} />SSMS procedures</button><button type="button" className={mode === "inline" ? "selected" : ""} onClick={() => chooseMode("inline")}><Code2 size={12} />Next.js SQL</button></div>
      <button className="button button-primary login-submit" disabled={submitting}>{submitting ? "Checking account…" : <>Sign in securely <ArrowRight size={14} /></>}</button>
    </form>}
    <div className="login-footer"><Database size={13} /><span>Passwords are verified against salted SQL Server verifiers. Database credentials remain server-side.</span></div>
    <p className="login-demo-note">Fictional demo records are available only when SQL Server is not configured.</p>
  </section><div className="login-side-note"><span className="login-side-mark">01</span><p>Clear records.<br /><strong>Careful access.</strong></p></div></main>;
}
