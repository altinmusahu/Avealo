import { Link } from "@/lib/i18n/navigation";
import { Accordion } from "@/components/ui/Accordion";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { JsonLd } from "@/components/seo/JsonLd";
import { HowItWorksStrip } from "./HowItWorksStrip";
import { PlanCatalogue } from "./PlanCatalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import { buildMetadata, pageSeo } from "@/lib/seo";
import { faqSchema, itemListSchema, webPageSchema } from "@/lib/schema";
import { getCatalogue } from "@/server/modules/catalogue/megaesim";
import styles from "@/styles/plans/catalogue.module.css";

type Category = "destinations" | "countries" | "regions";
type Params = PageProps<"/[lang]/esim">["searchParams"];

const pages = {
  destinations: { name: "eSIMs", title: "Travel eSIM Plans for Every Destination", intro: "Find data plans for your next trip." },
  countries: { name: "Country eSIMs", title: "Country eSIM Plans for International Travel", intro: "Choose your destination to compare local plans by data allowance and trip length." },
  regions: { name: "Regional eSIMs", title: "Regional eSIM Plans for Multi-Country Trips", intro: "Check every stop on your itinerary and find a single plan for the journey." },
} as const;

const questions = {
  countries: [
    { question: "Which country should I choose?", answer: "Choose the country where you’ll use mobile data. Open its plans to compare the available allowances, validity periods and network details." },
    { question: "Will a country eSIM work on my next stop?", answer: "A country plan covers the destination on its product page. For a trip across borders, check whether a regional plan lists every stop, including overnight connections." },
    { question: "Can I keep my home number?", answer: "On a compatible dual-SIM phone, you can keep your home line for calls and texts and select your travel eSIM for data. Your home carrier’s roaming charges may still apply to its line." },
  ],
  regions: [
    { question: "How do I compare regions with overlapping coverage?", answer: "Enter your stops separated by commas to find regions that include them all. Open each candidate and check its coverage list against the rest of your itinerary. Then compare available data and validity for the whole trip." },
    { question: "Does a regional eSIM include every country in the region?", answer: "Coverage follows the countries listed for the product. Neighbouring countries, islands and overseas territories can have different coverage. Check each stop before buying." },
    { question: "When is a global plan a better fit?", answer: "If your trip spans several regions, compare the Global eSIM’s included countries with your route. A country or regional plan can still fit better for a shorter leg of the journey." },
  ],
};

function matchesCategory(kind: string, category: Category) {
  return category === "destinations" || kind === (category === "countries" ? "country" : "super");
}

export async function directoryMetadata(category: Category, searchParams: Params) {
  const [params, { entries, unavailable }] = await Promise.all([searchParams, getCatalogue()]);
  const hasFilters = Object.keys(params).some((key) => !key.startsWith("utm_") && !["gclid", "fbclid", "msclkid"].includes(key));
  return buildMetadata({
    ...(await pageSeo(category)), path: ROUTES[category], absoluteTitle: true,
    index: !hasFilters && !unavailable && entries.some((entry) => entry.providerSlug && matchesCategory(entry.kind, category)),
  });
}

export async function DestinationDirectory({ category }: { category: Category }) {
  const { entries, unavailable } = await getCatalogue();
  const listed = entries.filter((entry) => matchesCategory(entry.kind, category) && (category === "destinations" || entry.providerSlug));
  const { title, intro, name } = pages[category];
  const crumbs: { label: string; href: string }[] = [{ label: "Home", href: ROUTES.home }, { label: "eSIMs", href: ROUTES.destinations }];
  if (category !== "destinations") crumbs.push({ label: name, href: ROUTES[category] });
  const faqs = category === "destinations" ? [] : questions[category];

  return (
    <>
      <JsonLd data={[
        webPageSchema({ type: "CollectionPage", name: title, description: (await pageSeo(category)).description, path: ROUTES[category] }),
        itemListSchema(listed.map((entry) => ({ name: `${entry.name} eSIM`, path: esimPath(entry.slug) }))),
        ...(faqs.length ? [faqSchema(faqs)] : []),
      ]} />
      <PlanCatalogue category={category} title={title} description={intro} entries={listed}
        unavailable={unavailable || (category !== "destinations" && !entries.some((entry) => entry.providerSlug))}
        breadcrumb={<Breadcrumb items={crumbs} tone="light" />} />
      <section className={`container ${styles.guidance}`}>
        {category === "destinations" ? <HowItWorksStrip /> : (
          <>
            <h2>{category === "countries" ? "One destination, one data plan" : "Plan for the border crossing"}</h2>
            <p>{category === "countries"
              ? "For a stay in one country, start with its local plans. Match the validity to your arrival and departure dates, then choose a data allowance for maps, messages and the apps you use on the move."
              : "Make a list of your stops, including side trips. A region’s name is a starting point. Its coverage list shows where you can use the same eSIM. Network availability varies within each country."}</p>
            <nav className={styles.guideLinks} aria-label="Compare plan types">
              {category === "regions" ? <Link href={ROUTES.countries}>Compare country eSIMs</Link> : <Link href={ROUTES.regions}>Explore regional eSIMs</Link>}
              <Link href={ROUTES.global}>Check Global coverage</Link>
              <Link href={ROUTES.guide}>Read the travel eSIM guide</Link>
            </nav>
            <h2>{name} FAQ</h2>
            <Accordion name="category-faq" items={faqs.map(({ question, answer }, i) => ({ id: `faq-${i + 1}`, title: question, body: answer }))} />
          </>
        )}
      </section>
    </>
  );
}
