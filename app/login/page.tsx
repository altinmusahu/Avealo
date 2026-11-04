import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { LoginArt } from "@/components/auth/AuthArt";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/api";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";

export const metadata: Metadata = { title: "Log in · Avealo" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, staff } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;

  const session = await getCurrentSession();
  if (session) redirect(session.user.emailVerified ? safeNextPath(nextPath) : "/verify-email");

  return (
    <AuthSplit tone="brand" panel={<LoginArt />}>
      <LoginForm next={nextPath} staff={staff === "1"} />
    </AuthSplit>
  );
}
