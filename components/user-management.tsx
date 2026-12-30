"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowUpDown, Check, CircleAlert, KeyRound, Plus, Power, Search, ShieldCheck, UserRound, X } from "lucide-react";
import type { DataAccessMode } from "@/lib/db/types";

type ManagedUser = { id: number; email: string; displayName: string; isActive: boolean; failedAttempts: number; lockedUntil: string | null; lastLoginAt: string | null; createdAt: string };
type UserForm = { email: string; password: string; isActive: boolean };
const blankForm = (): UserForm => ({ email: "", password: "", isActive: true });
const formatDate = (value: string | null) => value ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : "Never";

export function UserManagement() {
  const [mode, setMode] = useState<DataAccessMode>("procedures");
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [source, setSource] = useState<"demo" | "sqlserver">("sqlserver");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState<UserForm>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"email-asc" | "email-desc" | "name-asc" | "name-desc" | "status-active" | "created-desc" | "created-asc" | "lastLogin-desc">("email-asc");

  useEffect(() => {
    const saved = window.localStorage.getItem("staffsql-access-mode");
    if (saved === "inline" || saved === "procedures") setMode(saved);
  }, []);
  useEffect(() => { window.localStorage.setItem("staffsql-access-mode", mode); void loadUsers(); }, [mode, page]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 2600); return () => window.clearTimeout(timer); }, [toast]);

  async function loadUsers() {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/users?mode=${mode}&page=${page}&pageSize=8`, { cache: "no-store" });
      const payload = await response.json() as { users?: ManagedUser[]; page?: number; totalPages?: number; total?: number; mode?: DataAccessMode | "demo"; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "User accounts are unavailable.");
      setUsers(payload.users ?? []); setTotalPages(payload.totalPages ?? 1); setTotal(payload.total ?? 0);
      setSource(payload.mode === "demo" ? "demo" : "sqlserver");
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "User accounts are unavailable."); }
    finally { setLoading(false); }
  }

  const activeCount = useMemo(() => users.filter((user) => user.isActive).length, [users]);
  const visibleUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? users.filter((user) =>
          user.email.toLowerCase().includes(q) ||
          user.displayName.toLowerCase().includes(q) ||
          String(user.id).includes(q)
        )
      : users;
    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "email-desc": return b.email.localeCompare(a.email);
        case "name-asc": return a.displayName.localeCompare(b.displayName);
        case "name-desc": return b.displayName.localeCompare(a.displayName);
        case "status-active": return Number(b.isActive) - Number(a.isActive) || a.email.localeCompare(b.email);
        case "created-desc": return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case "created-asc": return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case "lastLogin-desc": {
          const aTime = a.lastLoginAt ? new Date(a.lastLoginAt).getTime() : 0;
          const bTime = b.lastLoginAt ? new Date(b.lastLoginAt).getTime() : 0;
          return bTime - aTime;
        }
        case "email-asc":
        default:
          return a.email.localeCompare(b.email);
      }
    });
  }, [users, search, sortBy]);
  function openCreate() { setEditing(null); setForm(blankForm()); setFormError(""); setModalOpen(true); }
  function openEdit(user: ManagedUser) { setEditing(user); setForm({ email: user.email, password: "", isActive: user.isActive }); setFormError(""); setModalOpen(true); }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setFormError("");
    try {
      const url = editing ? `/api/users/${editing.id}?mode=${mode}` : `/api/users?mode=${mode}`;
      const response = await fetch(url, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: form.email, password: form.password || undefined, isActive: form.isActive }) });
      const payload = await response.json() as { user?: ManagedUser; error?: string };
      if (!response.ok || !payload.user) throw new Error(payload.error ?? "User could not be saved.");
      setUsers((current) => editing ? current.map((user) => user.id === payload.user!.id ? payload.user! : user) : [...current, payload.user!].sort((a, b) => a.email.localeCompare(b.email)));
      setModalOpen(false); setToast(editing ? "User account updated." : "User account created.");
    } catch (saveError) { setFormError(saveError instanceof Error ? saveError.message : "User could not be saved."); }
    finally { setSaving(false); }
  }

  async function changeStatus(user: ManagedUser) {
    const nextActive = !user.isActive;
    const action = nextActive ? "reactivate" : "deactivate";
    const prompt = nextActive
      ? `Reactivate ${user.email}? This will allow the account to sign in again.`
      : `Deactivate ${user.email}? The record and its history will be kept, but sign-in will be disabled.`;
    if (!window.confirm(prompt)) return;
    setError("");
    try {
      const body = JSON.stringify(nextActive
        ? { email: user.email, isActive: true, confirmationEmail: user.email }
        : { confirmationEmail: user.email });
      const response = await fetch(`/api/users/${user.id}?mode=${mode}`, {
        method: nextActive ? "PATCH" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body,
      });
      const payload = await response.json() as { user?: ManagedUser; error?: string };
      if (!response.ok || !payload.user) throw new Error(payload.error ?? `Account could not be ${action}d.`);
      setUsers((current) => current.map((item) => item.id === user.id ? payload.user! : item));
      setToast(nextActive ? "User account reactivated." : "User account deactivated.");
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : `User could not be ${action}d.`);
    }
  }

  return <>
    <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>Users</strong></div><div className="topbar-right"><span className="topbar-date">ACCOUNT OPERATIONS</span><span className="topbar-divider" /><span className="topbar-action"><ShieldCheck size={12} />{source === "demo" ? "Fictional demo accounts" : "SQL-backed accounts"}</span></div></header>
    <div className="page-heading"><div><div className="eyebrow">Access directory <span className="source-tag">{source === "demo" ? "DEMO ACCOUNTS" : "DATABASE USERS"}</span></div><h1>Users</h1><p className="page-subtitle">Provision and maintain the accounts allowed to enter this workspace.</p></div><div className="page-heading-actions"><div className="mode-switch" role="group" aria-label="SQL access mode"><button className={`mode-option ${mode === "procedures" ? "selected" : ""}`} onClick={() => setMode("procedures")}><KeyRound size={12} />SSMS</button><button className={`mode-option ${mode === "inline" ? "selected" : ""}`} onClick={() => setMode("inline")}><UserRound size={12} />Next.js SQL</button></div><button className="button button-primary" disabled={loading} onClick={openCreate}><Plus size={14} />Add user</button></div></div>
    <div className="notice"><ShieldCheck size={15} /><span><strong>{activeCount} {source === "demo" ? "fictional " : ""}active accounts.</strong> Passwords are stored as salted verifiers. Deactivation preserves the account and audit history; at least one active account must remain. This sample has no role-based permissions; every signed-in account can manage users and employee records.</span></div>
    {error && <div className="error-banner" role="alert"><CircleAlert size={14} /> {error}</div>}
    <section className="panel employees-panel user-panel"><div className="employees-head"><div className="employees-title"><h2>Account directory</h2><span className="count-badge">{visibleUsers.length} {visibleUsers.length === 1 ? "account" : "accounts"}</span></div><div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}><label className="studio-search" style={{ minWidth: "220px" }}><Search size={13} /><input type="search" list="user-search-suggestions" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, email, or #" aria-label="Search users" /></label><datalist id="user-search-suggestions">{users.map((user) => <option key={`email-${user.id}`} value={user.email}>{user.displayName}</option>)}{users.map((user) => <option key={`name-${user.id}`} value={user.displayName}>{user.email}</option>)}</datalist><label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.85rem" }}><ArrowUpDown size={13} /><select value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)} aria-label="Sort users"><option value="email-asc">Email (A–Z)</option><option value="email-desc">Email (Z–A)</option><option value="name-asc">Name (A–Z)</option><option value="name-desc">Name (Z–A)</option><option value="status-active">Status (Active first)</option><option value="created-desc">Created (Newest)</option><option value="created-asc">Created (Oldest)</option><option value="lastLogin-desc">Last sign-in (Newest)</option></select></label></div></div><div className="table-scroll"><table className="employee-table user-table"><thead><tr><th>Account</th><th>Status</th><th>Failed attempts</th><th>Last sign-in</th><th>Created</th><th><span className="visually-hidden">Actions</span></th></tr></thead><tbody>{loading ? <tr><td colSpan={6}><div className="loading-note">Loading accounts…</div></td></tr> : visibleUsers.length === 0 ? <tr><td colSpan={6}><div className="empty-note"><strong>No accounts found</strong>{search ? "Try clearing or changing your search." : "Provision the first account from the operator utility."}</div></td></tr> : visibleUsers.map((user) => <tr key={user.id}><td><div className="employee-name"><span className="employee-avatar user-avatar"><UserRound size={13} /></span><span className="employee-primary"><strong>{user.displayName}</strong><span>{user.email} · Account #{user.id}</span></span></div></td><td><span className={`status-pill ${user.isActive ? "status-active" : "status-inactive"}`}><span className="status-dot" />{user.isActive ? "Active" : "Inactive"}</span>{user.lockedUntil && new Date(user.lockedUntil) > new Date() && <span className="lock-note">Locked until {formatDate(user.lockedUntil)}</span>}</td><td className="date-cell">{user.failedAttempts}</td><td className="date-cell">{formatDate(user.lastLoginAt)}</td><td className="date-cell">{formatDate(user.createdAt)}</td><td><div className="row-actions"><button className="button button-quiet user-action" onClick={() => openEdit(user)}>Edit</button><button className="icon-button row-action" aria-label={user.isActive ? `Deactivate ${user.email}` : `Reactivate ${user.email}`} title={user.isActive ? "Deactivate account" : "Reactivate account"} onClick={() => void changeStatus(user)}><Power size={14} /></button></div></td></tr>)}</tbody></table></div><div className="table-footer"><span>{total} total accounts</span><div className="footer-pages"><button className="page-chip" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>‹</button><span className="page-status">{page} / {totalPages}</span><button className="page-chip" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>›</button></div></div></section>
    {modalOpen && <UserModal editing={editing} form={form} saving={saving} error={formError} onChange={setForm} onClose={() => setModalOpen(false)} onSubmit={save} />}
    {toast && <div className="toast" role="status"><Check size={14} />{toast}</div>}
  </>;
}

function UserModal({ editing, form, saving, error, onChange, onClose, onSubmit }: { editing: ManagedUser | null; form: UserForm; saving: boolean; error: string; onChange: (form: UserForm) => void; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title"><div className="modal-head"><div><h2 id="user-modal-title">{editing ? "Edit user" : "Add user"}</h2><p>{editing ? "Update the email or reset the password. Change account status from the directory." : "Create a database-backed workspace account."}</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={17} /></button></div><form className="login-form" onSubmit={onSubmit}><label className="field"><span>Email</span><input type="email" required maxLength={254} value={form.email} onChange={(event) => onChange({ ...form, email: event.target.value })} /></label><label className="field"><span>{editing ? "New password (optional)" : "Password"}</span><input type="password" minLength={12} maxLength={128} required={!editing} value={form.password} onChange={(event) => onChange({ ...form, password: event.target.value })} placeholder="12+ characters" /></label>{editing && <p className="security-caption">Current status: <strong>{editing.isActive ? "Active" : "Inactive"}</strong>. Use the separate directory control for confirmed deactivation or reactivation.</p>}{error && <p className="modal-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : "Create account"}</button></div></form></section></div>;
}
