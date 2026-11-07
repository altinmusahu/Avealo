import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { HowItWorksStrip } from "@/components/plans/HowItWorksStrip";
import { PlanPicker } from "@/components/plans/PlanPicker";
import { ArrowLeft, Bolt, ShieldCheck, Signal } from "@/components/ui/icons";
import { CATALOGUE, findEntry, introFor } from "@/lib/catalogue";
import { destinationPhoto, regionalEntryFor } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo";
import styles from "@/styles/plans/country-page.module.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return CATALOGUE.map((entry) => ({ slug: entry.slug }));
}

export async function generateMetadata({ params }: PageProps<"/esim/[slug]">): Promise<Metadata> {
  const entry = findEntry((await params).slug);
  if (!entry) return {};
  return buildMetadata({
    title: `${entry.name} eSIM — travel data plans`,
    description: introFor(entry),
    path: esimPath(entry.slug),
  });
}

const FEATURES = [
  { icon: Signal, title: "4G / 5G", body: "High-speed data" },
  { icon: Bolt, title: "Instant setup", body: "Get online in minutes" },
  { icon: ShieldCheck, title: "No roaming fees", body: "Stay connected locally" },
];

export default async function DestinationPage({ params, searchParams }: PageProps<"/esim/[slug]">) {
  const entry = findEntry((await params).slug);
  if (!entry) notFound();
  const { plan } = await searchParams;
  const regional = entry.kind === "country" ? regionalEntryFor(entry) : null;
  // Switzerland gets the alpine panorama, as in the design.
  const photo = entry.slug === "switzerland" ? "/images/backg.png" : destinationPhoto(entry);

  return (
    <>
      <div className={`container ${styles.page}`}>
        <section className={styles.hero} aria-labelledby="destination-title">
          <Image src={photo} alt="" fill priority sizes="(max-width: 1200px) 95vw, 1120px" className={styles.photo} />
          <Link href={ROUTES.destinations} className={styles.back} aria-label="Back to all destinations">
            <ArrowLeft width={18} height={18} />
          </Link>
          <div className={styles.heroContent}>
            <div className={styles.title}>
              <DestinationFlag entry={entry} size={46} />
              <h1 id="destination-title">{entry.name}</h1>
            </div>
            <ul className={styles.features}>
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <li key={title}>
                  <Icon width={22} height={22} />
                  <span>
                    <strong>{title}</strong>
                    <small>{body}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <PlanPicker
          key={entry.slug + String(plan ?? "")}
          entry={entry}
          regionalEntry={regional}
          initialPlanId={typeof plan === "string" ? plan : undefined}
        />

        <div className={styles.strip}>
          <HowItWorksStrip />
        </div>
      </div>

      <svg className={styles.mountains} viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 140V70l120-40 110 45 150-60 120 50 140-55 160 70 130-45 150 50 140-60 120 40v125Z" fill="#e9ebf6" />
        <path d="M0 140V95l160-45 140 50 170-40 150 45 160-55 170 60 140-35 170 40 180-50v120Z" fill="#dfe2f2" />
      </svg>
    </>
  );
}
