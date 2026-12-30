import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { MySqlLab } from "@/components/mysql-lab";
import { getCurrentSessionUser } from "@/lib/auth/current-user";

export const metadata: Metadata = { title: "MySQL Lab" };

export default async function MySqlPage() {
  const sessionUser = await getCurrentSessionUser();
  return (
    <AppShell sessionUser={sessionUser}>
      <MySqlLab />
    </AppShell>
  );
}
