import { Link } from "@/lib/i18n/navigation";
import Image from "next/image";
import { PageMessages } from "@/components/i18n/PageMessages";
import { InstallHelp } from "@/components/plans/PlanInfo";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { JsonLd } from "@/components/seo/JsonLd";
import { getMessages } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { pageMetadata, pageSeo } from "@/lib/seo";
import styles from "@/styles/plans/catalogue.module.css";

export const generateMetadata = () => pageMetadata("guide");

export default async function GuidePage() {
  const { guide: t, contact, ui } = await getMessages();
  return (
    <>
      <JsonLd data={await webPageSchema({ name: t.title, description: (await pageSeo("guide")).description, path: ROUTES.guide })} />
      <header className={styles.hero}>
        <Image src="/images/flight.jpg" alt="" fill priority sizes="100vw" className={styles.heroImage} />
        <div className={`container ${styles.heroCopy}`}>
          <Breadcrumb tone="light" items={[{ label: ui.home, href: ROUTES.home }, { label: t.crumb, href: ROUTES.guide }]} />
          <h1>{t.title}</h1>
          <p className={styles.lede}>{t.lead}</p>
        </div>
      </header>
      <div className="container">
        <section className={styles.guidance}>
          <h2>{t.beforeTitle}</h2>
          <p>{t.beforeBody}</p>
          <nav className={styles.guideLinks} aria-label={t.linksLabel}>
            <Link href={ROUTES.devices}>{t.links.phone}</Link>
            <Link href={ROUTES.countries}>{t.links.country}</Link>
            <Link href={ROUTES.regions}>{t.links.regional}</Link>
            <Link href={ROUTES.global}>{t.links.global}</Link>
          </nav>
          <h2>{t.setupTitle}</h2>
          <p>{t.setupBody}</p>
          <PageMessages namespaces={["plans"]}>
            <InstallHelp />
          </PageMessages>
        </section>
        <CtaBanner title={t.ctaTitle} body={t.ctaBody}>
          <Link className={CtaBanner.primary} href={ROUTES.faq}>{t.ctaHelp}</Link>
          <Link className="btn" href={ROUTES.contact}>{contact.schemaName}</Link>
        </CtaBanner>
      </div>
    </>
  );
}
