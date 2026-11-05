import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlanPicker } from "@/components/plans/PlanPicker";
import { CoverageAndSteps, IncludedSection, RelatedPlans } from "@/components/plans/PlanSections";
import { JsonLd } from "@/components/seo/JsonLd";
import { Accordion } from "@/components/ui/Accordion";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Check, Wifi } from "@/components/ui/icons";
import {
  CATALOGUE,
  faqsFor,
  findEntry,
  introFor,
  planOptions,
  regionLabel,
  relatedEntries,
  type CatalogueEntry,
} from "@/lib/catalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import { faqSchema } from "@/lib/schema";
import { buildMetadata } from "@/lib/seo";
import page from "@/styles/layout/inner-page.module.css";
import styles from "@/styles/plans/plan-detail.module.css";

/** Every destination is prerendered at build time; any other slug is a real 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return CATALOGUE.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: PageProps<"/esim/[slug]">): Promise<Metadata> {
  const entry = findEntry((await params).slug);
  if (!entry) return {};
  return buildMetadata({
    title: entry.kind === "country" ? `${entry.name} eSIM — travel data plans` : `${entry.name} eSIM — multi-country data`,
    description: introFor(entry),
    path: esimPath(entry.slug),
  });
}

/** "COUNTRY PLAN · ASIA PACIFIC", "SUPER PLAN · [N] COUNTRIES", "GLOBAL PLAN · WORLDWIDE" */
function eyebrowFor(entry: CatalogueEntry) {
  if (entry.kind === "country") return `Country plan · ${regionLabel(entry.region)}`;
  if (entry.kind === "super") return `Super plan · ${entry.countryCount} countries`;
  return "Global plan · Worldwide";
}

export default async function DestinationPage({ params }: PageProps<"/esim/[slug]">) {
  const entry = findEntry((await params).slug);
  if (!entry) notFound();

  const faqs = faqsFor(entry);

  return (
    <div className={`container ${page.page}`}>
      <JsonLd data={faqSchema(faqs)} />
      <div className={styles.top}>
        <div className={styles.hero}>
          <Breadcrumb
            items={[
              { label: "Home", href: ROUTES.home },
              { label: "eSIM destinations", href: ROUTES.destinations },
              { label: entry.name, href: esimPath(entry.slug) },
            ]}
          />
          <div className={styles.heroRow}>
            <span className={styles.heroTile} aria-hidden="true">
              {entry.heroCode ?? entry.code}
            </span>
            <div>
              <p className="eyebrow">{eyebrowFor(entry)}</p>
              <h1 className={`display ${styles.heroTitle}`}>
                {entry.name} <span className="accent">eSIM</span>
              </h1>
            </div>
          </div>
          <p className={styles.intro}>{introFor(entry)}</p>
          <ul className={styles.pills} aria-label="Plan features">
            <li>
              <Wifi /> [CARRIER] network
            </li>
            <li>
              <Check /> Hotspot allowed
            </li>
            <li>
              <Check /> Data only
            </li>
            <li>
              <Check /> Instant QR
            </li>
          </ul>
        </div>

        <PlanPicker name={entry.name} options={planOptions(entry)} />
      </div>

      <IncludedSection entry={entry} />
      <CoverageAndSteps entry={entry} />

      <section className={`${styles.section} ${styles.faq}`} aria-labelledby="faq-title" data-reveal>
        <div>
          <p className="eyebrow">{entry.name} FAQ</p>
          <h2 id="faq-title" className={`display ${styles.sectionTitle}`}>
            Good to <span className="accent">know.</span>
          </h2>
        </div>
        <Accordion
          name="plan-faq"
          defaultOpen="faq-0"
          items={faqs.map((faq, index) => ({ id: `faq-${index}`, title: faq.question, body: faq.answer }))}
        />
      </section>

      <RelatedPlans entries={relatedEntries(entry)} />
    </div>
  );
}
