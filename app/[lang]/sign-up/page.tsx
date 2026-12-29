import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { SignUpForm } from "@/components/auth/SignUpForm";
import { planPathFor } from "@/lib/catalogue";
import { getOptionalSession } from "@/server/modules/auth/auth.guard";
import { ROUTES } from "@/lib/routes";
import { googleSignInNotice } from "@/server/modules/auth/google";
import { getMessages, localizeHref } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getMessages()).auth.register.title,
    alternates: { canonical: "/sign-up" },
    robots: { index: false, follow: true },
  };
}

export default async function SignUpPage({
  searchParams,
}: PageProps<"/[lang]/sign-up">) {
  // After verifying their email, people go back to the plan they picked (or all plans).
  const { plan, google } = await searchParams;
  const afterVerify = planPathFor(plan);

  const session = await getOptionalSession();
  if (session?.user.emailVerified)
    redirect(await localizeHref(afterVerify === ROUTES.destinations ? ROUTES.accountHome : afterVerify));
  if (session)
    redirect(await localizeHref(`/verify-email/?next=${encodeURIComponent(afterVerify)}`));

  return (
    <AuthSplit
      mode="signup"
      switchHref={`/login/?next=${encodeURIComponent(afterVerify)}`}
    >
      <SignUpForm
        afterVerify={afterVerify}
        plan={typeof plan === "string" ? plan : undefined}
        googleNotice={googleSignInNotice(google)}
      />
    </AuthSplit>
  );
}
