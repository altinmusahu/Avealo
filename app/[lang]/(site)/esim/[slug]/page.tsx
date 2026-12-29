import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import { PageMessages } from "@/components/i18n/PageMessages";
import { notFoundMetadata } from "@/components/layout/NotFoundPage";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { LEAF } from "@/components/ui/Logo";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { CoverageLine } from "@/components/plans/PlanInfo";
import { PlanPicker } from "@/components/plans/PlanPicker";
import { PlanSelectionProvider } from "@/components/plans/PlanSelection";
import { PlanTabs } from "@/components/plans/PlanTabs";
import {
  Antenna,
  ArrowRight,
  BookOpen,
  Calendar,
  Cart,
  Globe,
  Grid,
  Handset,
  Headset,
  Plane,
  Smartphone,
  Wifi,
} from "@/components/ui/icons";
import { findEntry, type CatalogueEntry } from "@/lib/catalogue";
import capitals from "@/lib/map-capitals.json";
import { regionalEntryFor } from "@/lib/destination-presentation";
import { introFor } from "@/lib/i18n/catalogue";
import { format } from "@/lib/i18n/format";
import { getLocale, getMessages, getUnits } from "@/lib/i18n/server";
import { ROUTES, esimPath } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo";
import { getPlans } from "@/server/modules/catalogue/catalogue";
import { getPageCatalogue } from "@/server/modules/catalogue/localized";
import styles from "@/styles/plans/country-page.module.css";

export async function generateMetadata({ params }: PageProps<"/[lang]/esim/[slug]">): Promise<Metadata> {
  const [{ slug }, { entries, unavailable }, locale, messages] = await Promise.all([params, getPageCatalogue(), getLocale(), getMessages()]);
  const entry = findEntry(slug, entries);
  if (!entry) return unavailable ? {} : notFoundMetadata();
  return buildMetadata({
    title: format(messages.destination.metaTitle, { name: entry.name }),
    description: introFor(entry, locale, messages),
    path: esimPath(entry.slug),
  });
}

const STEP_ICONS = [Cart, Grid, Plane];

/**
 * Country outlines generated from Natural Earth into public/images/maps/{code}.svg,
 * with the capital's position on that outline (percent of the square map box)
 * in lib/map-capitals.json. Without a known capital the pin sits in the middle.
 */
function mapFor(entry: CatalogueEntry) {
  if (entry.kind !== "country") return null;
  const code = entry.code.toLowerCase();
  if (!existsSync(path.join(process.cwd(), "public", "images", "maps", `${code}.svg`))) return null;
  const capital = (capitals as Record<string, { name: string; x: number; y: number } | undefined>)[code];
  return { src: `/images/maps/${code}.svg`, capital: capital ?? null };
}

export default async function DestinationPage({ params, searchParams }: PageProps<"/[lang]/esim/[slug]">) {
  const [{ slug }, { plan }, { entries, unavailable }, locale, messages, u] = await Promise.all([
    params,
    searchParams,
    getPageCatalogue(),
    getLocale(),
    getMessages(),
    getUnits(),
  ]);
  const { destination: t, plans: planTexts, ui } = messages;
  if (unavailable) {
    return (
      <div className={`container ${styles.unavailable}`} role="status">
        <h1>{planTexts.catalogue.unavailable.title}</h1>
        <Link href={ROUTES.destinations}>{planTexts.catalogue.unavailable.browse}</Link>
      </div>
    );
  }
  const entry = findEntry(slug, entries);
  if (!entry) notFound();
  const global = entry.slug === "global" ? null : findEntry("global", entries);
  const loaded = await getPlans(entry);
  const plans = loaded ?? [];
  const map = mapFor(entry);
  const isCountry = entry.kind === "country";
  const name = { name: entry.name };
  const days = plans.flatMap((option) => (option.validityDays === null ? [] : [option.validityDays]));
  const minDays = days.length ? Math.min(...days) : null;
  const maxDays = days.length ? Math.max(...days) : null;
  const noExpiry = plans.some((option) => option.validityDays === null);
  const range =
    minDays === null || maxDays === null
      ? null
      : minDays === maxDays ? u.days(minDays) : format(t.facts.range, { min: minDays, max: maxDays });
  const validity =
    range === null
      ? noExpiry ? t.facts.neverExpires : t.facts.depends
      : noExpiry ? format(t.facts.orNoExpiry, { validity: range }) : range;
  // "Travelling beyond…?": the region for a country, Global for a region.
  const beyond =
    entry.kind === "country" ? regionalEntryFor(entry, entries) : entry.kind === "super" ? global : null;

  const faqs = [
    { question: t.faq.whereQuestion, answer: isCountry ? format(t.faq.whereCountry, name) : t.faq.whereMulti },
    { question: t.faq.whichQuestion, answer: t.faq.whichAnswer },
    { question: t.faq.includesQuestion, answer: t.faq.includesAnswer },
  ];

  const steps = t.steps.map(({ title, body }, index) => ({
    icon: STEP_ICONS[index],
    title,
    body: index === 2 && isCountry ? format(t.landCountry, name) : body,
  }));

  // Only claim what every plan on the page has.
  const allData = plans.length > 0 && plans.every((option) => option.details?.kind === "data");
  const allHotspot = plans.length > 0 && plans.every((option) => option.details?.hotspot === true);

  const facts = [
    { icon: Calendar, title: t.facts.starts, body: isCountry ? format(t.facts.startsCountry, name) : t.facts.startsMulti },
    {
      icon: Calendar,
      title: t.facts.validity,
      body: validity,
    },
    {
      icon: Handset,
      title: t.facts.calls,
      body: allData ? t.facts.dataOnly : plans.length ? t.facts.seePlan : t.facts.checkPlan,
    },
    { icon: Wifi, title: t.facts.hotspot, body: allHotspot ? t.facts.allowed : t.facts.depends },
  ];

  return (
    <PageMessages namespaces={["plans"]}>
    <PlanSelectionProvider
      key={entry.slug + String(plan ?? "")}
      entry={entry}
      plans={loaded}
      initialPlanId={typeof plan === "string" ? plan : undefined}
    >
      <div className={styles.page}>
        <div className={`container ${styles.layout}`}>
          <section className={styles.intro} aria-labelledby="destination-title">
            <Breadcrumb
              tone="light"
              items={[
                { label: ui.home, href: ROUTES.home },
                { label: t.esims, href: ROUTES.destinations },
                ...(entry.kind === "country" ? [{ label: t.countryEsims, href: ROUTES.countries }] : entry.kind === "super" ? [{ label: t.regionalEsims, href: ROUTES.regions }] : []),
                { label: entry.kind === "global" ? format(t.heading, name) : entry.name, href: esimPath(entry.slug) },
              ]}
            />

            <div className={styles.titleRow}>
              <div className={styles.titleText}>
                <div className={styles.title}>
                  <DestinationFlag entry={entry} size={52} className={styles.flag} />
                  <h1 id="destination-title">{format(t.heading, name)}</h1>
                </div>
                <p className={styles.lead}>
                  {isCountry ? format(t.lead, name) : introFor(entry, locale, messages)}
                </p>
              </div>
              <div className={styles.territory} aria-hidden="true">
                {map ? (
                  <>
                    <span className={styles.territoryShape} style={{ "--map": `url(${map.src})` } as React.CSSProperties} />
                    {/* The teal drop from the Avealo logo, on the capital. */}
                    <span
                      className={styles.pin}
                      style={{ left: `${map.capital?.x ?? 50}%`, top: `${map.capital?.y ?? 50}%` }}
                      // The list of capitals is in English only.
                      title={locale === "en" ? map.capital?.name : undefined}
                    >
                      <svg viewBox="1212 114 86 72">
                        <path d={LEAF} />
                      </svg>
                    </span>
                  </>
                ) : (
                  <Globe className={styles.territoryGlobe} />
                )}
              </div>
            </div>

          </section>

          <aside className={styles.picker}>
            <PlanPicker pageSlug={entry.slug} />
          </aside>

          <section className={styles.info} aria-label={format(t.glance, name)}>
            <div className={styles.coverage}>
              <span className={styles.factIcon}>
                <Antenna width={22} height={22} />
              </span>
              <div>
                <strong>{planTexts.info.coverage}</strong>
                <span><CoverageLine /></span>
              </div>
              <a href="#plan-details">{t.viewDetails} <ArrowRight width={14} height={14} /></a>
            </div>

            <ul className={styles.facts}>
              {facts.map(({ icon: Icon, title, body }) => (
                <li key={title}>
                  <span className={styles.factIcon}>
                    <Icon width={20} height={20} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    {body}
                  </span>
                </li>
              ))}
            </ul>

            <ul className={styles.quickLinks}>
              <li>
                <Link href={`${ROUTES.devices}?back=${encodeURIComponent(esimPath(entry.slug))}`}>
                  <Smartphone width={16} height={16} /> {planTexts.checkPhone} <ArrowRight width={12} height={12} />
                </Link>
              </li>
              <li>
                <a href="#installation">
                  <BookOpen width={16} height={16} /> {t.links.installation} <ArrowRight width={12} height={12} />
                </a>
              </li>
              <li>
                <Link href={`${ROUTES.contact}?topic=before-buying`}>
                  <Headset width={16} height={16} /> {t.links.support} <ArrowRight width={12} height={12} />
                </Link>
              </li>
            </ul>
          </section>
        </div>

        <div className="container">
          <section className={styles.how} aria-labelledby="how-title">
            <h2 id="how-title">{planTexts.strip.title}</h2>
            <ol>
              {steps.map(({ icon: Icon, title, body }, index) => (
                <li key={title}>
                  <span className={styles.stepIcon} aria-hidden="true">
                    <Icon width={34} height={34} />
                  </span>
                  <span className={styles.stepNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className={styles.stepText}>
                    <strong>{title}</strong>
                    {body}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <PlanTabs faqs={faqs} />

          {beyond && (
            <section className={styles.beyond} aria-labelledby="beyond-title">
              <span className={styles.beyondMark} aria-hidden="true">
                {beyond.code === "EU" ? <EuStars /> : <Globe width={64} height={64} />}
              </span>
              <div>
                <h2 id="beyond-title">{format(t.beyond.title, name)}</h2>
                <p className={styles.beyondLead}>{format(t.beyond.lead, { name: beyond.name })}</p>
                {beyond.countryCount && <p>{format(t.beyond.body, { countries: u.countries(Number(beyond.countryCount)) })}</p>}
              </div>
              <Link href={esimPath(beyond.slug)} className={styles.beyondLink}>
                {format(t.beyond.link, { name: beyond.name })} <ArrowRight />
              </Link>
            </section>
          )}
        </div>
      </div>
    </PlanSelectionProvider>
    </PageMessages>
  );
}

/** The ring of twelve stars from the European flag. */
function EuStars() {
  return (
    <svg viewBox="0 0 80 80" width="80" height="80">
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        const x = 40 + Math.sin(angle) * 30;
        const y = 40 - Math.cos(angle) * 30;
        return (
          <path
            key={i}
            transform={`translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(0.32)`}
            d="M0-15 3.5-4.8H14.3L5.6 1.6 8.9 12 0 5.7-8.9 12-5.6 1.6-14.3-4.8H-3.5Z"
            fill="#ffcc00"
          />
        );
      })}
    </svg>
  );
}
