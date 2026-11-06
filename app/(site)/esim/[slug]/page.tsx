import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlanPicker } from "@/components/plans/PlanPicker";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { JsonLd } from "@/components/seo/JsonLd";
import { Accordion } from "@/components/ui/Accordion";
import {
  ArrowRight,
  Check,
  QrCode,
  Shield,
  Smartphone,
} from "@/components/ui/icons";
import { CATALOGUE, faqsFor, findEntry, introFor } from "@/lib/catalogue";
import {
  destinationPhoto,
  regionalEntryFor,
} from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import { faqSchema } from "@/lib/schema";
import { buildMetadata } from "@/lib/seo";
import styles from "@/styles/plans/country-page.module.css";
export const dynamicParams = false;
export function generateStaticParams() {
  return CATALOGUE.map((entry) => ({ slug: entry.slug }));
}
export async function generateMetadata({
  params,
}: PageProps<"/esim/[slug]">): Promise<Metadata> {
  const entry = findEntry((await params).slug);
  if (!entry) return {};
  return buildMetadata({
    title: `${entry.name} eSIM — travel data plans`,
    description: introFor(entry),
    path: esimPath(entry.slug),
  });
}
export default async function DestinationPage({
  params,
  searchParams,
}: PageProps<"/esim/[slug]">) {
  const entry = findEntry((await params).slug);
  if (!entry) notFound();
  const { plan } = await searchParams;
  const faqs = faqsFor(entry);
  const regional = entry.kind === "country" ? regionalEntryFor(entry) : null;
  return (
    <div className={`container ${styles.page}`}>
      <JsonLd data={faqSchema(faqs)} />
      <section className={styles.hero} aria-labelledby="destination-title">
        <Image
          src={
            entry.slug === "switzerland"
              ? "/images/switzerland.jpg"
              : destinationPhoto(entry)
          }
          alt={`${entry.name} landscape`}
          fill
          priority
          sizes="(max-width: 1180px) 95vw, 1100px"
        />
        <Link
          href={ROUTES.destinations}
          className={styles.back}
          aria-label="Back to all destinations"
        >
          <ArrowRight width={22} height={22} />
        </Link>
        <div className={styles.heroContent}>
          <div className={styles.title}>
            <DestinationFlag entry={entry} />
            <h1 id="destination-title">{entry.name}</h1>
          </div>
          <ul className={styles.features}>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M4 21v-5m5 5V11m5 10V6m5 15V2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                />
              </svg>
              <span>
                <strong>4G / 5G</strong>
                <small>High-speed data</small>
              </span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="m13 2-9 12h7l-1 8L20 9h-8l1-7Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
              <span>
                <strong>Instant setup</strong>
                <small>Get online in minutes</small>
              </span>
            </li>
            <li>
              <Shield />
              <span>
                <strong>No roaming fees</strong>
                <small>Stay connected locally</small>
              </span>
            </li>
          </ul>
        </div>
      </section>
      <PlanPicker
        key={entry.slug + String(plan ?? "")}
        entry={entry}
        regionalEntry={regional}
        initialPlanId={typeof plan === "string" ? plan : undefined}
      />
      <section className={styles.how} aria-labelledby="country-how-title">
        <div className={styles.howIntro}>
          <Smartphone />
          <div>
            <h2 id="country-how-title">How it works</h2>
            <p>Get online in 3 simple steps.</p>
          </div>
        </div>
        <ol>
          <li>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M2 3h3l3 13h11l3-10H6M9 21h.01M18 21h.01"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>1. Choose a plan</span>
          </li>
          <li>
            <QrCode />
            <span>2. Install your eSIM</span>
          </li>
          <li>
            <Check />
            <span>3. Stay connected</span>
          </li>
        </ol>
      </section>
      <details className={styles.questions}>
        <summary>Questions about your {entry.name} eSIM?</summary>
        <Accordion
          name={`faq-${entry.slug}`}
          items={faqs.map((faq, index) => ({
            id: `faq-${index}`,
            title: faq.question,
            body: faq.answer,
          }))}
        />
      </details>
      <svg
        className={styles.mountains}
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="m0 120 145-65 32 15 85-64 105 93 71-21 70 28 120-32 49 18 145-86 105 74 60-10 76 50Z"
          fill="#e8e2dc"
        />
        <path
          d="m0 120 175-40 91-74-30 76 49-18 82 35 92 21 135-42 47 28 184-98-51 70 40-20 56 28 92-18 133 52Z"
          fill="#f0eae4"
        />
        <path
          d="m0 120 265-75-29 37 30-76-59 65-29 9Zm640 0 185-112-51 70 40-20-26 35 72 27Z"
          fill="#faf6f1"
        />
      </svg>
    </div>
  );
}
