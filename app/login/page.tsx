import { LoginForm } from "@/components/login-form";
import { defaultDataAccessMode } from "@/lib/db";

type LoginPageProps = { searchParams: Promise<{ error?: string; setup?: string; next?: string }> };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return <LoginForm errorCode={typeof params.error === "string" ? params.error : ""} setupRequired={params.setup === "required"} next={typeof params.next === "string" ? params.next : "/"} defaultMode={defaultDataAccessMode()} />;
}
