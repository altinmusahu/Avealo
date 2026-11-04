import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AppPromo } from "@/components/marketing/AppPromo";
import { AppShowcase } from "@/components/marketing/AppShowcase";
import { Destinations } from "@/components/marketing/Destinations";
import { FinalCta } from "@/components/marketing/FinalCta";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { Plans } from "@/components/marketing/Plans";
import { RevealObserver } from "@/components/ui/RevealObserver";
import { initials } from "@/lib/format";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";

export default async function Home() {
  // Reading the session cookie makes this page render per request.
  const session = await getCurrentSession();
  const account = session && { initials: initials(session.user.name, session.user.email) };

  return (
    <>
      <SiteHeader account={account} />
      <main>
        <Hero />
        <HowItWorks />
        <AppShowcase />
        <Destinations />
        <AppPromo />
        <Plans />
        <FinalCta />
      </main>
      <SiteFooter />
      <RevealObserver />
    </>
  );
}
