import Link from "next/link";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { PlanCatalogue } from "@/components/plans/PlanCatalogue";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { CATALOGUE } from "@/lib/catalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import { itemListSchema, webPageSchema } from "@/lib/schema";
import { PAGE_SEO, pageMetadata } from "@/lib/seo";
import styles from "@/styles/layout/inner-page.module.css";

// Searches (?q=…) are the same page, so the canonical is always /esim/.
export const metadata = pageMetadata("destinations");

export default async function DestinationsPage({ searchParams }: PageProps<"/esim">) {
  const { q } = await searchParams;

  return (
    <div className={`container ${styles.page}`}>
      <JsonLd
        data={[
          webPageSchema({ type: "CollectionPage", name: "All eSIM destinations", description: PAGE_SEO.destinations.description, path: ROUTES.destinations }),
          itemListSchema(CATALOGUE.map((entry) => ({ name: `${entry.name} eSIM`, path: esimPath(entry.slug) }))),
        ]}
      />

      <header className={styles.hero}>
        <Breadcrumb
          align="center"
          items={[
            { label: "Home", href: ROUTES.home },
            { label: "eSIM destinations", href: ROUTES.destinations },
          ]}
        />
        <h1 className={`display ${styles.title}`}>
          Travel eSIMs for
          <br />
          <span className="accent">every destination.</span>
        </h1>
        <p className={styles.lede}>
          Find the data plan for your trip, from one country to the whole world. Every plan installs in
          seconds and keeps your number on.
        </p>
      </header>

      <PlanCatalogue initialQuery={typeof q === "string" ? q : ""} />

      <div className={styles.after}>
        <CtaBanner
          title="Can’t find your destination?"
          body="Tell us where you’re going and we’ll point you to the right plan."
        >
          <Link href={ROUTES.contact} className={CtaBanner.primary}>
            Contact us
          </Link>
          <Link href={ROUTES.devices} className={CtaBanner.ghost}>
            Check my phone
          </Link>
        </CtaBanner>
      </div>
    </div>
  );
}
