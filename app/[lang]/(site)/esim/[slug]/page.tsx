import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { LEAF } from "@/components/ui/Logo";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { PlanPicker } from "@/components/plans/PlanPicker";
import { PlanSelectionProvider } from "@/components/plans/PlanSelection";
import { PlanTabs } from "@/components/plans/PlanTabs";
import {
  Antenna,
  ArrowRight,
  Bolt,
  BookOpen,
  Calendar,
  Cart,
  Check,
  Globe,
  Grid,
  Handset,
  Headset,
  Layers,
  Lock,
  NoEntry,
  Plane,
  Signal,
  Smartphone,
  Wifi,
} from "@/components/ui/icons";
import { findEntry, introFor, faqsFor, planOptions, type CatalogueEntry } from "@/lib/catalogue";
import capitals from "@/lib/map-capitals.json";
import { regionalEntryFor } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo";
import { getCatalogue, getMegaEsimPlans } from "@/server/modules/catalogue/megaesim";
import styles from "@/styles/plans/country-page.module.css";

export async function generateMetadata({ params }: PageProps<"/[lang]/esim/[slug]">): Promise<Metadata> {
  const [{ slug }, { entries }] = await Promise.all([params, getCatalogue()]);
  const entry = findEntry(slug, entries);
  if (!entry) return {};
  return buildMetadata({
    title: `${entry.name} eSIM — travel data plans`,
    description: introFor(entry),
    path: esimPath(entry.slug),
  });
}

const STEPS = [
  { icon: Cart, title: "Choose a plan", body: "Pick the data amount and duration that fits your trip." },
  { icon: Grid, title: "Install your eSIM", body: "Follow the simple steps in our installation guide." },
  { icon: Plane, title: "Land connected", body: (place: string) => `In ${place}, select your travel eSIM for mobile data.` },
];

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

function coverageLine(entry: CatalogueEntry) {
  if (entry.kind !== "country") return entry.countryCount ? `${entry.countryCount} countries` : "Multi-country";
  const row = entry.coverage?.find((country) => country.code === entry.code);
  return row?.status === "covered" && row.networks?.length ? row.networks.join(" · ") : `Partner networks in ${entry.name}`;
}

export default async function DestinationPage({ params, searchParams }: PageProps<"/[lang]/esim/[slug]">) {
  const [{ slug }, { plan }, { entries, unavailable }] = await Promise.all([params, searchParams, getCatalogue()]);
  if (unavailable) {
    return (
      <div className={`container ${styles.unavailable}`} role="status">
        <h1>The eSIM catalogue is temporarily unavailable</h1>
        <Link href={ROUTES.destinations}>Browse destinations</Link>
      </div>
    );
  }
  const entry = findEntry(slug, entries);
  if (!entry) notFound();
  const preview = Boolean(entry.providerSlug);
  const regional = entry.kind === "country" && !preview ? regionalEntryFor(entry, entries) : null;
  const global = entry.slug === "global" ? null : findEntry("global", entries);
  const providerPlans = preview ? await getMegaEsimPlans(entry) : undefined;
  const map = mapFor(entry);
  const place = entry.kind === "country" ? entry.name : "a covered country";
  const days = (preview ? providerPlans ?? [] : planOptions(entry)).map((option) => option.validityDays);
  const minDays = days.length ? Math.min(...days) : null;
  const maxDays = days.length ? Math.max(...days) : null;
  // "Travelling beyond…?": the region for a country, Global for a region.
  const beyond =
    entry.kind === "country" ? regionalEntryFor(entry, entries) : entry.kind === "super" ? global : null;

  const faqs = [
    ...(preview ? [
      { question: "Where can I use this plan?", answer: entry.kind === "country" ? `This plan is for ${entry.name}. Check the selected plan’s network details before you buy.` : "Check the country list under Coverage & networks for every stop on your route. Local signal depends on the partner network." },
      { question: "Which data allowance and validity do I get?", answer: "Choose an option in the plan picker. Your plan summary shows the allowance, duration and price for that option." },
      { question: "Does my plan include calls or hotspot?", answer: "Open Plan details for the selected option to check calls, texts and hotspot support." },
    ] : faqsFor(entry)),
    ...(preview
      ? []
      : [
          {
            question: "Can I use my phone as a hotspot?",
            answer: "Yes. Hotspot sharing is allowed, so you can share your data with a laptop or a travel companion.",
          },
          {
            question: "What are the refund terms?",
            answer:
              "If the eSIM hasn’t been installed or activated, you can cancel for a full refund within 5 days of purchase. Once it’s installed or activated it can’t be refunded, unless it doesn’t work because of a fault we can’t fix.",
          },
        ]),
  ];

  // Provider plans say per plan whether hotspot and calls are included; only claim what every plan has.
  const plans = providerPlans ?? [];
  const allData = !preview || (plans.length > 0 && plans.every((option) => option.details?.kind === "data"));
  const allHotspot = !preview || (plans.length > 0 && plans.every((option) => option.details?.hotspot === true));

  const facts = [
    { icon: Calendar, title: "Starts", body: !allData ? "Check the selected plan’s activation terms" : `When it first connects in ${place}` },
    {
      icon: Calendar,
      title: "Validity",
      body: minDays === null ? "Depends on the plan" : minDays === maxDays ? `${minDays} days` : `From ${minDays} to ${maxDays} days`,
    },
    {
      icon: Handset,
      title: "Calls & texts",
      body: allData ? "Data only — keep your home number" : plans.length ? "See selected plan" : "Check plan availability",
    },
    { icon: Wifi, title: "Hotspot", body: allHotspot ? "Allowed" : "Depends on the plan" },
  ];

  return (
    <PlanSelectionProvider
      key={entry.slug + String(plan ?? "")}
      entry={entry}
      regionalEntry={regional}
      globalEntry={preview ? null : global}
      providerPlans={providerPlans}
      initialPlanId={typeof plan === "string" ? plan : undefined}
    >
      <div className={styles.page}>
        <div className={`container ${styles.layout}`}>
          <section className={styles.intro} aria-labelledby="destination-title">
            <Breadcrumb
              tone="light"
              items={[
                { label: "Home", href: ROUTES.home },
                { label: "eSIMs", href: ROUTES.destinations },
                ...(entry.kind === "country" ? [{ label: "Country eSIMs", href: ROUTES.countries }] : entry.kind === "super" ? [{ label: "Regional eSIMs", href: ROUTES.regions }] : []),
                { label: entry.kind === "global" ? `${entry.name} eSIM` : entry.name, href: esimPath(entry.slug) },
              ]}
            />

            <div className={styles.titleRow}>
              <div className={styles.titleText}>
                <div className={styles.title}>
                  <DestinationFlag entry={entry} size={52} className={styles.flag} />
                  <h1 id="destination-title">{entry.name} eSIM</h1>
                </div>
                <p className={styles.lead}>
                  {entry.kind === "country"
                    ? `Get online in ${entry.name} in minutes with reliable 4G/5G data, instant setup, and zero roaming surprises.`
                    : introFor(entry)}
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
                      title={map.capital?.name}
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

          <section className={styles.info} aria-label={`${entry.name} plan at a glance`}>
            <div className={styles.coverage}>
              <span className={styles.factIcon}>
                <Antenna width={22} height={22} />
              </span>
              <div>
                <strong>Coverage &amp; networks</strong>
                <span>{coverageLine(entry)}</span>
              </div>
              <a href="#plan-details">View coverage and plan details <ArrowRight width={14} height={14} /></a>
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
                  <Smartphone width={16} height={16} /> Check my phone <ArrowRight width={12} height={12} />
                </Link>
              </li>
              <li>
                <a href="#installation">
                  <BookOpen width={16} height={16} /> Installation guide <ArrowRight width={12} height={12} />
                </a>
              </li>
              <li>
                <Link href={`${ROUTES.contact}?topic=before-buying`}>
                  <Headset width={16} height={16} /> Support <ArrowRight width={12} height={12} />
                </Link>
              </li>
            </ul>
          </section>
        </div>

        <div className="container">
          <section className={styles.how} aria-labelledby="how-title">
            <h2 id="how-title">How it works</h2>
            <ol>
              {STEPS.map(({ icon: Icon, title, body }, index) => (
                <li key={title}>
                  <span className={styles.stepIcon} aria-hidden="true">
                    <Icon width={34} height={34} />
                  </span>
                  <span className={styles.stepNumber} aria-hidden="true">
                    {index + 1}
                  </span>
                  <span className={styles.stepText}>
                    <strong>{title}</strong>
                    {typeof body === "function" ? body(place) : body}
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
                <h2 id="beyond-title">Traveling beyond {entry.name}?</h2>
                <p className={styles.beyondLead}>Explore {beyond.name} eSIMs.</p>
                <p>
                  One eSIM for {beyond.countryCount ?? "many"} countries, with the same easy setup and reliable data.
                </p>
              </div>
              <Link href={esimPath(beyond.slug)} className={styles.beyondLink}>
                View {beyond.name} eSIMs <ArrowRight />
              </Link>
            </section>
          )}
        </div>
      </div>
    </PlanSelectionProvider>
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
