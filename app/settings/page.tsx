import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { DatabaseConnectionStatus } from "@/components/database-connection-status";
import { SettingsPanel } from "@/components/settings-panel";
import { getCurrentSessionUser } from "@/lib/auth/current-user";
import { defaultDataAccessMode } from "@/lib/db";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const sessionUser = await getCurrentSessionUser();
  return <AppShell sessionUser={sessionUser}>
    <DatabaseConnectionStatus mode={defaultDataAccessMode()} />
    <SettingsPanel />
  </AppShell>;
}
