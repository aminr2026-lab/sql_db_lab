import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { UserManagement } from "@/components/user-management";
import { getCurrentSessionUser } from "@/lib/auth/current-user";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const sessionUser = await getCurrentSessionUser();
  return <AppShell sessionUser={sessionUser}><UserManagement /></AppShell>;
}
