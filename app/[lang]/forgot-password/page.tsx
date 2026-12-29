import type { Metadata } from "next";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { getMessages } from "@/lib/i18n/server";
import { ForgotPasswordForm } from "@/components/auth/PasswordResetForms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).auth.forgot.metaTitle, robots: { index: false, follow: false } };
}

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/[lang]/forgot-password">) {
  const { email } = await searchParams;
  return (
    <AuthSplit mode="reset">
      <ForgotPasswordForm defaultEmail={typeof email === "string" ? email : undefined} />
    </AuthSplit>
  );
}
