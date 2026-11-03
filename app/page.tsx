import { Cta } from "@/components/Cta";
import { Destinations } from "@/components/Destinations";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { Navbar } from "@/components/Navbar";
import { Plans } from "@/components/Plans";
import { RevealObserver } from "@/components/RevealObserver";
import { initials } from "@/lib/format";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";

export default async function Home() {
  // Reading the session cookie makes this page render per request.
  const session = await getCurrentSession();
  const account = session && { initials: initials(session.user.name, session.user.email) };

  return (
    <>
      <Navbar account={account} />
      <main>
        <Hero />
        <Destinations />
        <HowItWorks />
        <Plans />
        <Cta />
      </main>
      <Footer />
      <RevealObserver />
    </>
  );
}
