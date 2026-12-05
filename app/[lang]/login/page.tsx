import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/api";
import { getOptionalSession } from "@/server/modules/auth/auth.guard";
import { ROUTES } from "@/lib/routes";
import { googleSignInNotice } from "@/server/modules/auth/google";
import { localizeHref } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Log in",
  alternates: {
    canonical: "/login",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function LoginPage({ searchParams }: PageProps<"/[lang]/login">) {
  const { next, staff, reset, google } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;

  const session = await getOptionalSession();
  if (session?.user.emailVerified) redirect(await localizeHref(safeNextPath(nextPath)));
  if (session)
    redirect(
      await localizeHref(`/verify-email/?next=${encodeURIComponent(safeNextPath(nextPath, ROUTES.destinations))}`),
    );

  return (
    <AuthSplit
      mode="login"
      switchHref={
        nextPath
          ? `/sign-up/?plan=${encodeURIComponent(new URL(safeNextPath(nextPath), "https://avealo.invalid").searchParams.get("plan") ?? "")}`
          : undefined
      }
    >
      <LoginForm
        next={nextPath}
        googleNotice={googleSignInNotice(google)}
        staff={staff === "1"}
        initialNotice={
          reset === "done" ? "Your password was changed — log in with the new one." : undefined
        }
      />
    </AuthSplit>
  );
}
