import { Link } from "@/lib/i18n/navigation";
import { Accordion } from "@/components/ui/Accordion";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { PageMessages } from "@/components/i18n/PageMessages";
import { JsonLd } from "@/components/seo/JsonLd";
import { HowItWorksStrip } from "./HowItWorksStrip";
import { PlanCatalogue } from "./PlanCatalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import { buildMetadata, pageSeo } from "@/lib/seo";
import { faqSchema, itemListSchema, webPageSchema } from "@/lib/schema";
import { format } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import { getCatalogue } from "@/server/modules/catalogue/catalogue";
import { getPageCatalogue } from "@/server/modules/catalogue/localized";
import styles from "@/styles/plans/catalogue.module.css";

type Category = "destinations" | "countries" | "regions";
type Params = PageProps<"/[lang]/esim">["searchParams"];

function matchesCategory(kind: string, category: Category) {
  return category === "destinations" || kind === (category === "countries" ? "country" : "super");
}

export async function directoryMetadata(category: Category, searchParams: Params) {
  const [params, { entries, unavailable }] = await Promise.all([searchParams, getCatalogue()]);
  const hasFilters = Object.keys(params).some((key) => !key.startsWith("utm_") && !["gclid", "fbclid", "msclkid"].includes(key));
  return buildMetadata({
    ...(await pageSeo(category)), path: ROUTES[category], absoluteTitle: true,
    index: !hasFilters && !unavailable && entries.some((entry) => matchesCategory(entry.kind, category)),
  });
}

export async function DestinationDirectory({ category }: { category: Category }) {
  const [{ entries, unavailable }, { directory: t, destination, ui }] = await Promise.all([getPageCatalogue(), getMessages()]);
  const listed = entries.filter((entry) => matchesCategory(entry.kind, category));
  const { title, intro } = t[category];
  const crumbs: { label: string; href: string }[] = [
    { label: ui.home, href: ROUTES.home },
    { label: destination.esims, href: ROUTES.destinations },
  ];
  if (category !== "destinations") {
    crumbs.push({ label: category === "countries" ? destination.countryEsims : destination.regionalEsims, href: ROUTES[category] });
  }
  const faqs = category === "destinations" ? [] : t[category].faq;

  return (
    <>
      <JsonLd data={[
        await webPageSchema({ type: "CollectionPage", name: title, description: (await pageSeo(category)).description, path: ROUTES[category] }),
        await itemListSchema(listed.map((entry) => ({ name: format(destination.heading, { name: entry.name }), path: esimPath(entry.slug) }))),
        ...(faqs.length ? [faqSchema(faqs)] : []),
      ]} />
      <PageMessages namespaces={["plans"]}>
        <PlanCatalogue category={category} title={title} description={intro} entries={listed}
          unavailable={unavailable}
          breadcrumb={<Breadcrumb items={crumbs} tone="light" />} />
      </PageMessages>
      <section className={`container ${styles.guidance}`}>
        {category === "destinations" ? <HowItWorksStrip /> : (
          <>
            <h2>{t[category].heading}</h2>
            <p>{t[category].guidance}</p>
            <nav className={styles.guideLinks} aria-label={t.compareLabel}>
              {category === "regions" ? <Link href={ROUTES.countries}>{t.compareCountry}</Link> : <Link href={ROUTES.regions}>{t.exploreRegional}</Link>}
              <Link href={ROUTES.global}>{t.checkGlobal}</Link>
              <Link href={ROUTES.guide}>{t.readGuide}</Link>
            </nav>
            <h2>{t[category].faqTitle}</h2>
            <Accordion name="category-faq" items={faqs.map(({ question, answer }, i) => ({ id: `faq-${i + 1}`, title: question, body: answer }))} />
          </>
        )}
      </section>
    </>
  );
}
