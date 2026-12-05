import type { Metadata } from "next";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { ForgotPasswordForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = {
  title: "Forgot password",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/[lang]/forgot-password">) {
  const { email } = await searchParams;
  return (
    <AuthSplit mode="reset">
      <ForgotPasswordForm defaultEmail={typeof email === "string" ? email : undefined} />
    </AuthSplit>
  );
}
