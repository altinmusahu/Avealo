import Link from "next/link";
import { DestinationCard } from "@/components/plans/DestinationCard";
import { ArrowRight } from "@/components/ui/icons";
import { SUPER_PLANS, findEntry, type CatalogueEntry } from "@/lib/catalogue";
import { ROUTES } from "@/lib/routes";
import popular from "@/styles/marketing/popular-plans.module.css";

/** "Regional & global eSIMs": for trips that cross borders, right after the popular destinations. */
export function RegionalPlans({ entries }: { entries: CatalogueEntry[] }) {
  const plans = SUPER_PLANS.flatMap(({ slug }) => {
    const entry = findEntry(slug, entries);
    return entry ? [entry] : [];
  });
  if (plans.length === 0) return null;

  return (
    <section className={`container ${popular.section}`} aria-labelledby="regional-title">
      <header className={popular.header}>
        <h2 id="regional-title">Regional &amp; global eSIMs</h2>
        <Link href={`${ROUTES.destinations}?type=super`} className={popular.all}>
          All regional plans <ArrowRight />
        </Link>
      </header>
      <ul className={popular.grid}>
        {plans.map((entry) => (
          <li key={entry.slug}>
            <DestinationCard entry={entry} />
          </li>
        ))}
      </ul>
    </section>
  );
}
