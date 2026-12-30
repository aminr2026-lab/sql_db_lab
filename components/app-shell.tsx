"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Database, History, LayoutDashboard, Menu, Settings, UserRound, UsersRound, X } from "lucide-react";
import type { ReactNode } from "react";
import type { SessionUser } from "@/lib/auth/session";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageToggle } from "@/components/language-toggle";
import { useLanguage } from "@/components/language-provider";

export function AppShell({ children, sessionUser }: { children: ReactNode; sessionUser: SessionUser | null }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const dashboardActive = pathname === "/";
  const studioActive = pathname.startsWith("/sql");
  const auditActive = pathname.startsWith("/audit");
  const settingsActive = pathname.startsWith("/settings");

  useEffect(() => {
    if (!sidebarExpanded) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarExpanded(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [sidebarExpanded]);

  return (
    <div className={`app-frame ${sidebarExpanded ? "sidebar-expanded" : "sidebar-collapsed"}`}>
      <aside className="sidebar" aria-label={t("workspace")}>
        <button
          type="button"
          className="sidebar-toggle"
          aria-label={sidebarExpanded ? t("collapseNavigation") : t("expandNavigation")}
          aria-expanded={sidebarExpanded}
          aria-controls="primary-navigation"
          title={sidebarExpanded ? t("collapseNavigation") : t("expandNavigation")}
          onClick={() => setSidebarExpanded((expanded) => !expanded)}
        >
          {sidebarExpanded ? <X size={16} /> : <Menu size={16} />}
        </button>
        <div className="sidebar-icon-actions"><LanguageToggle /><ThemeToggle /></div>
        <Link href="/" className="brand-lockup" aria-label="StaffSQL home" title="StaffSQL home">
          <span className="brand-mark" aria-hidden="true"><span /><span /></span>
          <span className="brand-word">STAFF<span>SQL</span><small>PEOPLE OPERATIONS</small></span>
        </Link>
        <div className="workspace-switcher" title={t("northstarStudio")} aria-label={t("northstarStudio")}>
          <span className="workspace-symbol"><UsersRound size={15} /></span>
          <span className="workspace-copy"><strong>{t("northstarStudio")}</strong><small>{t("workspace")}</small></span>
        </div>
        <div className="nav-label">{t("workspace")}</div>
        <nav id="primary-navigation" className="primary-nav" aria-label={t("workspace")}>
          <Link className={`nav-link ${dashboardActive ? "active" : ""}`} href="/" title={t("employees")} aria-label={t("employees")}>
            <LayoutDashboard size={17} strokeWidth={1.8} /><span>{t("employees")}</span><span className="nav-count">01</span>
          </Link>
          <Link className={`nav-link ${studioActive ? "active" : ""}`} href="/sql" title={t("sqlStudio")} aria-label={t("sqlStudio")}>
            <BookOpen size={17} strokeWidth={1.8} /><span>{t("sqlStudio")}</span><span className="nav-count">02</span>
          </Link>
          <Link className={`nav-link ${pathname.startsWith("/users") ? "active" : ""}`} href="/users" title={t("users")} aria-label={t("users")}>
            <UserRound size={17} strokeWidth={1.8} /><span>{t("users")}</span><span className="nav-count">03</span>
          </Link>
          <Link className={`nav-link ${auditActive ? "active" : ""}`} href="/audit" title={t("auditLog")} aria-label={t("auditLog")}>
            <History size={17} strokeWidth={1.8} /><span>{t("auditLog")}</span><span className="nav-count">04</span>
          </Link>
          <Link className={`nav-link ${settingsActive ? "active" : ""}`} href="/settings" title={t("settings")} aria-label={t("settings")}>
            <Settings size={17} strokeWidth={1.8} /><span>{t("settings")}</span><span className="nav-count">05</span>
          </Link>
          <Link className={`nav-link ${pathname.startsWith("/mysql") ? "active" : ""}`} href="/mysql" title="MySQL Lab" aria-label="MySQL Lab">
            <Database size={17} strokeWidth={1.8} /><span>MySQL Lab</span><span className="nav-count">06</span>
          </Link>
        </nav>
        <div className="sidebar-divider" />
        <div className="nav-label">{t("connection")}</div>
        <div className="connection-card" title={`${t("sqlServerTsql")} · ${t("serverSideAccess")}`} aria-label={t("connection")}>
          <span className="connection-dot" />
          <div><strong>SQL Server</strong><small>{t("serverSideAccess")}</small></div>
          <Database size={15} className="muted-icon" />
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-tip"><span className="tip-number">?</span><p>{t("twoWays")}<br /><b>{t("oneSource")}</b></p><ArrowUpRight size={14} /></div>
          <div className="profile-row" role="group" aria-label={sessionUser ? `${t("sqlAccount")}: ${sessionUser.email}` : t("fictionalDataset")} title={sessionUser?.email ?? t("fictionalDataset")}>
            <div className="profile-avatar">{sessionUser ? sessionUser.email.slice(0, 2).toUpperCase() : "DM"}</div>
            <div className="profile-copy"><strong title={sessionUser?.email}>{sessionUser?.email ?? t("workspace")}</strong><small>{sessionUser ? t("sqlAccount") : t("fictionalDataset")}</small></div>
          </div>
        </div>
      </aside>
      <button
        type="button"
        className="sidebar-backdrop"
        aria-label={t("closeNavigation")}
        aria-hidden={!sidebarExpanded}
        tabIndex={sidebarExpanded ? 0 : -1}
        onClick={() => setSidebarExpanded(false)}
      />
      <main id="main" className="main-area">{children}</main>
    </div>
  );
}
