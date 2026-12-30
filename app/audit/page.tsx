import { AppShell } from "@/components/app-shell";
import { AuditLog } from "@/components/audit-log";
import { getCurrentSessionUser } from "@/lib/auth/current-user";

export const dynamic = "force-dynamic";

export default async function AuditPage() {
  const sessionUser = await getCurrentSessionUser();
  return <AppShell sessionUser={sessionUser}><AuditLog /></AppShell>;
}
