import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { SignUpArt } from "@/components/auth/AuthArt";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";

export const metadata: Metadata = { title: "Create your account · Avealo" };

export default async function SignUpPage() {
  const session = await getCurrentSession();
  if (session) redirect(session.user.emailVerified ? "/account" : "/verify-email");

  return (
    <AuthSplit tone="light" panel={<SignUpArt />}>
      <SignUpForm />
    </AuthSplit>
  );
}
