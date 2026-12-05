import { Link } from "@/lib/i18n/navigation";
import Image from "next/image";
import { InstallHelp } from "@/components/plans/PlanInfo";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { JsonLd } from "@/components/seo/JsonLd";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { pageMetadata, pageSeo } from "@/lib/seo";
import styles from "@/styles/plans/catalogue.module.css";

export const generateMetadata = () => pageMetadata("guide");

export default async function GuidePage() {
  return (
    <>
      <JsonLd data={webPageSchema({ name: "Travel eSIM guide", description: (await pageSeo("guide")).description, path: ROUTES.guide })} />
      <header className={styles.hero}>
        <Image src="/images/flight.jpg" alt="" fill priority sizes="100vw" className={styles.heroImage} />
        <div className={`container ${styles.heroCopy}`}>
          <Breadcrumb tone="light" items={[{ label: "Home", href: ROUTES.home }, { label: "Guide", href: ROUTES.guide }]} />
          <h1>Travel eSIM guide</h1>
          <p className={styles.lede}>Choose coverage for your route, install your eSIM and get connected when you land.</p>
        </div>
      </header>
      <div className="container">
        <section className={styles.guidance}>
          <h2>Before you buy</h2>
          <p>Check that your exact phone model supports eSIM and is carrier-unlocked. For a single stop, start with a country plan. For a longer itinerary, check every destination against the regional or global coverage list, then compare data and validity.</p>
          <nav className={styles.guideLinks} aria-label="Plan your trip">
            <Link href={ROUTES.devices}>Check my phone</Link>
            <Link href={ROUTES.countries}>Country plans</Link>
            <Link href={ROUTES.regions}>Regional coverage</Link>
            <Link href={ROUTES.global}>Global coverage</Link>
          </nav>
          <h2>Set up your travel line</h2>
          <p>Open your installation details from your order email or My eSIMs while connected to Wi-Fi. Check the activation terms for the plan you bought before adding it to your phone.</p>
          <InstallHelp />
        </section>
        <CtaBanner title="Need a hand on arrival?" body="Find help with a QR code, choosing the right data line or connecting to a partner network.">
          <Link className={CtaBanner.primary} href={ROUTES.faq}>Open the help centre</Link>
          <Link className="btn" href={ROUTES.contact}>Contact Avealo</Link>
        </CtaBanner>
      </div>
    </>
  );
}
