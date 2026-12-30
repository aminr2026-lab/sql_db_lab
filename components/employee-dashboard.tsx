"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Activity, ArrowDownUp, ArrowUpRight, ArrowUp, ArrowDown, BriefcaseBusiness, CalendarDays, Check, CircleAlert, Code2, Database, Download, FilePlus2, LogOut, MoreHorizontal, Pencil, Plus, Search, UserCheck, UserX, UsersRound, X } from "lucide-react";
import type { DataAccessMode, Department, Employee, EmployeeInput, EmployeeStatus } from "@/lib/db/types";
import { departments as fallbackDepartments, employeeStatuses } from "@/lib/db/types";
import { useLanguage } from "@/components/language-provider";

type ApiEnvelope = { employees?: Employee[]; departments?: Department[]; source?: "demo" | "sqlserver"; error?: string; page?: number; pageSize?: number; total?: number; totalPages?: number };
type FormState = EmployeeInput;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const shortMoney = (amount: number) => amount >= 1000 ? `$${Math.round(amount / 1000)}k` : money.format(amount);
const dateText = (value: string) => new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
const initials = (employee: Employee) => `${employee.firstName.charAt(0)}${employee.lastName.charAt(0)}`.toUpperCase();
const avatarTones = ["#edf0ff|#5067c9", "#f9eee7|#b06d48", "#e8f4ef|#438367", "#f3edf8|#8560a5", "#fff3df|#a9792a", "#e9f0f6|#577b95"];
const toneFor = (employee: Employee) => avatarTones[(employee.id + employee.firstName.charCodeAt(0)) % avatarTones.length].split("|");
type SortKey = "name" | "department" | "title" | "status" | "salary" | "hireDate";
type SortState = { key: SortKey; dir: "asc" | "desc" };
const csvCell = (value: string | number) => { const text = String(value); const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
function exportCsv(rows: Employee[]) {
  const header = ["ID", "First name", "Last name", "Email", "Department", "Title", "Salary", "Hire date", "Status"];
  const lines = [header.join(","), ...rows.map((e) => [e.id, e.firstName, e.lastName, e.email, e.department, e.title, e.salary, e.hireDate.slice(0, 10), e.status].map(csvCell).join(","))];
  const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = `staffsql-employees-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}
const blankForm = (): FormState => ({ firstName: "", lastName: "", email: "", departmentId: fallbackDepartments[0]?.id ?? 1, title: "", salary: 90000, hireDate: new Date().toISOString().slice(0, 10), status: "Active" });

export function EmployeeDashboard() {
  const { translate: tr } = useLanguage();
  const [mode, setMode] = useState<DataAccessMode>("procedures");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [source, setSource] = useState<"demo" | "sqlserver" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toast, setToast] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortState>({ key: "name", dir: "asc" });
  const [confirming, setConfirming] = useState<Employee | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [pageMeta, setPageMeta] = useState({ page: 1, pageSize: 8, total: 0, totalPages: 1 });

  useEffect(() => {
    const saved = window.localStorage.getItem("staffsql-access-mode");
    if (saved === "inline" || saved === "procedures") setMode(saved);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("staffsql-access-mode", mode);
    setLoading(true);
    setError("");
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const query = new URLSearchParams({ mode, search, page: String(page), pageSize: String(pageMeta.pageSize), sort: sort.key, direction: sort.dir });
      if (departmentFilter !== "all") query.set("departmentId", departmentFilter);
      if (statusFilter !== "all") query.set("status", statusFilter);
      try {
        const response = await fetch(`/api/employees?${query.toString()}`, { cache: "no-store", signal: controller.signal });
        const payload = (await response.json()) as ApiEnvelope;
        if (!response.ok) throw new Error(payload.error ?? "Employee data is unavailable.");
        if (payload.source !== "demo" && payload.source !== "sqlserver") throw new Error("The data source could not be confirmed.");
        setEmployees(payload.employees ?? []);
        setDepartments(payload.departments ?? []);
        setSource(payload.source);
        setPageMeta({ page: payload.page ?? page, pageSize: payload.pageSize ?? pageMeta.pageSize, total: payload.total ?? 0, totalPages: payload.totalPages ?? 1 });
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Employee data is unavailable.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 90);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [mode, search, departmentFilter, statusFilter, page, sort, refreshVersion]);

  useEffect(() => {
    if (!modalOpen && !confirming) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setModalOpen(false); setConfirming(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, confirming]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => { setPage(1); }, [mode, search, departmentFilter, statusFilter, sort]);

  function toggleSort(key: SortKey) { setSort((current) => current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "salary" || key === "hireDate" ? "desc" : "asc" }); }

  const currentPage = pageMeta.page;
  const pageCount = pageMeta.totalPages;
  const resultStart = pageMeta.total ? (currentPage - 1) * pageMeta.pageSize + 1 : 0;
  const resultEnd = pageMeta.total ? resultStart + employees.length - 1 : 0;

  const activeCount = employees.reduce((count, employee) => count + (employee.status === "Active" ? 1 : 0), 0);
  const activePct = employees.length ? Math.round((activeCount / employees.length) * 100) : 0;
  const averageSalary = employees.length ? Math.round(employees.reduce((sum, employee) => sum + employee.salary, 0) / employees.length) : 0;
  const departmentCounts = employees.reduce<Record<number, number>>((counts, employee) => ({ ...counts, [employee.departmentId]: (counts[employee.departmentId] ?? 0) + 1 }), {});
  const deptCounts = departments.map((department) => ({ ...department, count: departmentCounts[department.id] ?? 0 })).sort((left, right) => right.count - left.count);
  const maxDeptCount = Math.max(1, ...deptCounts.map((department) => department.count));
  const sourceLabel = tr(source === "demo" ? "Demo dataset" : source === "sqlserver" ? "SQL Server connected" : loading ? "Checking data source" : "Data unavailable");
  const sourceTag = tr(source === "demo" ? "SAMPLE DATA" : source === "sqlserver" ? "LIVE SQL SERVER" : loading ? "CHECKING SOURCE" : "SOURCE UNVERIFIED");

  const ariaSort = (key: SortKey) => sort.key === key ? (sort.dir === "asc" ? "ascending" as const : "descending" as const) : "none" as const;

  function openCreate() {
    setEditing(null);
    setForm(blankForm());
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(employee: Employee) {
    setEditing(employee);
    setForm({ firstName: employee.firstName, lastName: employee.lastName, email: employee.email, departmentId: employee.departmentId, title: employee.title, salary: employee.salary, hireDate: employee.hireDate.slice(0, 10), status: employee.status });
    setFormError("");
    setModalOpen(true);
  }

  async function saveEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const url = editing ? `/api/employees/${editing.id}?mode=${mode}` : `/api/employees?mode=${mode}`;
      const response = await fetch(url, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const payload = (await response.json()) as { employee?: Employee; error?: string };
      if (!response.ok || !payload.employee) throw new Error(payload.error ?? "The employee could not be saved.");
      setRefreshVersion((value) => value + 1);
      setModalOpen(false);
      setToast(editing ? "Employee record updated." : "Employee added to the workspace.");
    } catch (saveError) {
      setFormError(saveError instanceof Error ? saveError.message : "The employee could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(employee: Employee) {
    setConfirming(null);
    const nextStatus: EmployeeStatus = employee.status === "Inactive" ? "Active" : "Inactive";
    try {
      const response = await fetch(`/api/employees/${employee.id}?mode=${mode}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: nextStatus }) });
      const payload = (await response.json()) as { employee?: Employee; error?: string };
      if (!response.ok || !payload.employee) throw new Error(payload.error ?? "The status could not be updated.");
      setRefreshVersion((value) => value + 1);
      setToast(nextStatus === "Inactive" ? `${employee.firstName} ${employee.lastName} marked inactive.` : `${employee.firstName} ${employee.lastName} reactivated.`);
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "The status could not be updated.");
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <>
      <header className="topbar">
        <div className="breadcrumbs"><span>{tr("Workspace")}</span><span className="crumb-slash">/</span><strong>{tr("People")}</strong></div>
        <div className="topbar-right"><span className="topbar-date">{tr("PEOPLE OPERATIONS")}</span><span className="topbar-divider" /><span className="topbar-action"><span className={`source-indicator ${source ?? "unknown"}`} />{sourceLabel}</span>{source === "sqlserver" && <button className="button signout-button" onClick={() => void signOut()}><LogOut size={12} />{tr("Sign out")}</button>}</div>
      </header>

      <div className="page-heading">
        <div><div className="eyebrow">{tr("People directory")} <span className="source-tag">{sourceTag}</span></div><h1>{tr("Employees")}</h1><p className="page-subtitle">{tr("One clear view of the people behind the work.")}</p></div>
        <div className="page-heading-actions"><DataAccessSwitch mode={mode} onChange={setMode} /><button className="button button-primary" disabled={!source || loading || Boolean(error)} onClick={openCreate}><Plus size={14} />{tr("Add employee")}</button></div>
      </div>

      {source === "demo" && !error && <div className="notice"><Database size={15} /><span><strong>{tr("Demo workspace.")}</strong> {tr("Changes live in this server session only. Add SQL Server settings to use persistent employee records.")}</span><a href="/sql#connection">{tr("Setup guide")} <ArrowUpRight size={12} /></a></div>}
      {error && <div className="error-banner" role="alert"><CircleAlert size={14} /> {error}</div>}

      <section className="metrics-grid" aria-label="Employee summary">
        <Metric label={tr("Employees loaded")} value={employees.length.toString().padStart(2, "0")} foot={<><span className="positive">{activeCount} {tr("active")}</span> · {tr("current page of")} {pageMeta.total} {tr("records")}</>} icon={<UsersRound size={14} />} />
        <Metric label={tr("Active share")} value={`${activePct}%`} foot={`${employees.length - activeCount} ${tr("away or inactive on this page")}`} icon={<Activity size={14} />} />
        <Metric label={tr("Departments")} value={departments.length.toString().padStart(2, "0")} foot={`${deptCounts.filter((department) => department.count > 0).length} ${tr("with team members")}`} icon={<BriefcaseBusiness size={14} />} />
        <Metric label={tr("Average salary")} value={shortMoney(averageSalary)} foot={`${tr("Annual base")} · ${tr(source === "demo" ? "fictional sample values" : source === "sqlserver" ? "loaded records" : "source unverified")}`} icon={<ArrowDownUp size={14} />} />
      </section>

      <section className="workspace-band">
        <div className="panel dept-panel">
          <div className="panel-header"><div className="panel-title"><h2>{tr("Team distribution")}</h2><span className="mini-label">{tr("BY DEPARTMENT")}</span></div><button className="icon-button tiny" aria-label={tr("Department distribution details")}><MoreHorizontal size={16} /></button></div>
          <div className="dept-list">{deptCounts.map((department) => <div className="dept-row" key={department.id}><span className="dept-name">{department.name}</span><div className="dept-track"><div className="dept-fill" style={{ width: `${Math.max(department.count ? 8 : 0, (department.count / maxDeptCount) * 100)}%` }} /></div><span className="dept-number">{department.count.toString().padStart(2, "0")}</span></div>)}</div>
        </div>
        <div className="mode-card"><div><span className="mini-label">SQL ACCESS · {mode === "procedures" ? "01 / 02" : "02 / 02"}</span><h2>{tr(mode === "procedures" ? "The database owns the query." : "The application owns the query.")}</h2><p>{tr(mode === "procedures" ? "Next.js calls vetted stored procedures created in SSMS." : "Next.js runs fixed, parameterized statements on the server.")}</p></div><a className="button" href="/sql">{tr("Explore SQL Studio")} <ArrowUpRight size={13} /></a><div className="mode-bar"><span /><span /></div></div>
      </section>

      <section className="panel employees-panel">
        <div className="employees-head"><div className="employees-title"><h2>{tr("Directory")}</h2><span className="count-badge">{pageMeta.total} {pageMeta.total === 1 ? tr("record") : tr("records")}</span></div>
          <div className="table-controls"><label className="search-wrap"><Search size={13} /><input className="search-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={tr("Search people…")} aria-label={tr("Search employees")} /></label><label className="visually-hidden" htmlFor="department-filter">{tr("Filter by department")}</label><select id="department-filter" className="filter-select" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="all">{tr("All teams")}</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select><label className="visually-hidden" htmlFor="status-filter">{tr("Filter by status")}</label><select id="status-filter" className="filter-select" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">{tr("All status")}</option>{employeeStatuses.map((status) => <option key={status} value={status}>{tr(status)}</option>)}</select><button className="button" disabled={!employees.length} onClick={() => exportCsv(employees)} title={tr("Download the loaded page as CSV")}><Download size={13} /><span>{tr("Export page")}</span></button></div>
        </div>
        <div className="table-scroll"><table className="employee-table"><thead><tr><th scope="col" aria-sort={ariaSort("name")}><button className="sort-button" onClick={() => toggleSort("name")}>{tr("Employee")}<SortIcon active={sort.key === "name"} dir={sort.dir} /></button></th><th scope="col" aria-sort={ariaSort("department")}><button className="sort-button" onClick={() => toggleSort("department")}>{tr("Department")}<SortIcon active={sort.key === "department"} dir={sort.dir} /></button></th><th scope="col" aria-sort={ariaSort("title")}><button className="sort-button" onClick={() => toggleSort("title")}>{tr("Role")}<SortIcon active={sort.key === "title"} dir={sort.dir} /></button></th><th scope="col" aria-sort={ariaSort("status")}><button className="sort-button" onClick={() => toggleSort("status")}>{tr("Status")}<SortIcon active={sort.key === "status"} dir={sort.dir} /></button></th><th scope="col" aria-sort={ariaSort("salary")}><button className="sort-button" onClick={() => toggleSort("salary")}>{tr("Salary / yr")}<SortIcon active={sort.key === "salary"} dir={sort.dir} /></button></th><th scope="col" aria-sort={ariaSort("hireDate")}><button className="sort-button" onClick={() => toggleSort("hireDate")}>{tr("Joined")}<SortIcon active={sort.key === "hireDate"} dir={sort.dir} /></button></th><th><span className="visually-hidden">{tr("Actions")}</span></th></tr></thead>
          <tbody>{loading ? <tr><td colSpan={7}><div className="loading-note">Loading employee records…</div></td></tr> : employees.length === 0 ? <tr><td colSpan={7}><div className="empty-note"><strong>No matching employees</strong>Try another search or add a new employee.</div></td></tr> : employees.map((employee) => { const [bg, color] = toneFor(employee); return <tr key={employee.id}>
            <td><div className="employee-name"><span className="employee-avatar" style={{ background: bg, color }}>{initials(employee)}</span><span className="employee-primary"><strong>{employee.firstName} {employee.lastName}</strong><span>{employee.email}</span></span></div></td>
            <td className="department-cell">{employee.department}</td><td className="role-cell">{employee.title}</td>
            <td><StatusBadge status={employee.status} /></td><td className="salary-cell">{money.format(employee.salary)}</td><td className="date-cell">{dateText(employee.hireDate)}</td>
            <td><div className="row-actions"><button className="icon-button row-action" aria-label={`Edit ${employee.firstName} ${employee.lastName}`} title="Edit employee" onClick={() => openEdit(employee)}><Pencil size={14} /></button><button className="icon-button row-action row-activate" aria-label={employee.status === "Inactive" ? `Reactivate ${employee.firstName}` : `Deactivate ${employee.firstName}`} title={employee.status === "Inactive" ? "Reactivate" : "Deactivate"} onClick={() => employee.status === "Inactive" ? void setStatus(employee) : setConfirming(employee)}>{employee.status === "Inactive" ? <UserCheck size={14} /> : <UserX size={14} />}</button></div></td>
          </tr>; })}</tbody></table></div>
        <div className="table-footer"><span>Showing {resultStart}–{resultEnd} of {pageMeta.total} matching · {employees.length} loaded on this page</span><div className="table-footer-right"><span className="footer-note"><CalendarDays size={12} /> {source === "demo" ? "Demo workspace" : source === "sqlserver" ? "SQL Server" : "Source unverified"}</span><div className="footer-pages"><button className="page-chip" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>‹</button><span className="page-status">{currentPage} / {pageCount}</span><button className="page-chip" aria-label="Next page" disabled={currentPage >= pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>›</button></div></div></div>
      </section>

      {modalOpen && <EmployeeModal editing={editing} form={form} departments={departments} saving={saving} error={formError} onChange={setForm} onClose={() => setModalOpen(false)} onSubmit={saveEmployee} />}
      {confirming && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirming(null); }}><section className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"><h2 id="confirm-title">Deactivate {confirming.firstName} {confirming.lastName}?</h2><p>The record is kept and can be reactivated at any time. Nothing is deleted.</p><div className="modal-actions"><button className="button" autoFocus onClick={() => setConfirming(null)}>Cancel</button><button className="button button-primary" onClick={() => void setStatus(confirming)}><UserX size={13} />Deactivate</button></div></section></div>}
      {toast && <div className="toast" role="status"><Check size={14} />{toast}</div>}
    </>
  );
}

function SortIcon({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
  if (!active) return <ArrowDownUp size={11} className="sort-icon" aria-hidden="true" />;
  return dir === "asc" ? <ArrowUp size={11} className="sort-icon on" aria-hidden="true" /> : <ArrowDown size={11} className="sort-icon on" aria-hidden="true" />;
}

function DataAccessSwitch({ mode, onChange }: { mode: DataAccessMode; onChange: (mode: DataAccessMode) => void }) {
  return <div className="mode-switch" role="group" aria-label="SQL Server data access implementation">
    <button className={`mode-option ${mode === "procedures" ? "selected" : ""}`} aria-pressed={mode === "procedures"} onClick={() => onChange("procedures")}><Database size={12} />SSMS</button>
    <button className={`mode-option ${mode === "inline" ? "selected" : ""}`} aria-pressed={mode === "inline"} onClick={() => onChange("inline")}><Code2 size={12} />Next.js SQL</button>
  </div>;
}

function Metric({ label, value, foot, icon }: { label: string; value: string; foot: React.ReactNode; icon: React.ReactNode }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div><div className="metric-value">{value}</div><div className="metric-foot">{foot}</div><div className="metric-accent" /></div>;
}

function StatusBadge({ status }: { status: EmployeeStatus }) {
  const className = status === "Active" ? "status-active" : status === "On leave" ? "status-leave" : "status-inactive";
  return <span className={`status-pill ${className}`}><span className="status-dot" />{status}</span>;
}

function EmployeeModal({ editing, form, departments, saving, error, onChange, onClose, onSubmit }: { editing: Employee | null; form: FormState; departments: Department[]; saving: boolean; error: string; onChange: (form: FormState) => void; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  function field<K extends keyof FormState>(key: K, value: FormState[K]) { onChange({ ...form, [key]: value }); }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="employee-modal-title">
    <div className="modal-head"><div><h2 id="employee-modal-title">{editing ? "Edit employee" : "Add employee"}</h2><p>{editing ? "Update the record and keep the directory current." : "Add a new person to the employee directory."}</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={17} /></button></div>
    <form onSubmit={onSubmit}><div className="modal-grid">
      <div className="field"><label htmlFor="first-name">First name</label><input id="first-name" required maxLength={60} value={form.firstName} onChange={(event) => field("firstName", event.target.value)} autoFocus /></div>
      <div className="field"><label htmlFor="last-name">Last name</label><input id="last-name" required maxLength={60} value={form.lastName} onChange={(event) => field("lastName", event.target.value)} /></div>
      <div className="field full"><label htmlFor="email">Work email</label><input id="email" type="email" required maxLength={254} value={form.email} onChange={(event) => field("email", event.target.value)} /></div>
      <div className="field"><label htmlFor="department">Department</label><select id="department" value={form.departmentId} onChange={(event) => field("departmentId", Number(event.target.value))}>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></div>
      <div className="field"><label htmlFor="job-title">Job title</label><input id="job-title" required maxLength={100} value={form.title} onChange={(event) => field("title", event.target.value)} /></div>
      <div className="field"><label htmlFor="salary">Annual salary (USD)</label><input id="salary" type="number" min="0" max="10000000" step="0.01" required value={form.salary} onChange={(event) => field("salary", Number(event.target.value))} /></div>
      <div className="field"><label htmlFor="hire-date">Hire date</label><input id="hire-date" type="date" required value={form.hireDate} onChange={(event) => field("hireDate", event.target.value)} /></div>
      <div className="field"><label htmlFor="employee-status">Status</label><select id="employee-status" value={form.status} onChange={(event) => field("status", event.target.value as EmployeeStatus)}>{employeeStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></div>
    </div>{error && <p className="modal-error" role="alert">{error}</p>}
      <div className="modal-actions"><button type="button" className="button" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : <><FilePlus2 size={13} />Create employee</>}</button></div>
    </form>
  </section></div>;
}
