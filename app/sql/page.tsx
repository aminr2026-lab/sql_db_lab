import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { SqlStudio } from "@/components/sql-studio";
import { getCurrentSessionUser } from "@/lib/auth/current-user";

export const metadata: Metadata = { title: "SQL Studio" };

export default async function SqlPage() {
  const sessionUser = await getCurrentSessionUser();
  return <AppShell sessionUser={sessionUser}><SqlStudio /></AppShell>;
}
