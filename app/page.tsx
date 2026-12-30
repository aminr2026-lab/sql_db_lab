import { AppShell } from "@/components/app-shell";
import { EmployeeDashboard } from "@/components/employee-dashboard";
import { getCurrentSessionUser } from "@/lib/auth/current-user";

export default async function HomePage() {
  const sessionUser = await getCurrentSessionUser();
  return <AppShell sessionUser={sessionUser}><EmployeeDashboard /></AppShell>;
}
