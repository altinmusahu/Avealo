import type { Metadata } from "next";
import Link from "next/link";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { PlanCatalogue } from "@/components/plans/PlanCatalogue";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import styles from "@/styles/layout/inner-page.module.css";

export const metadata: Metadata = {
  title: "All plans · Avealo",
  description: "Travel eSIM plans for every destination, from one country to the whole world.",
  // Searches (?q=…) are the same page, so they all point at /plans.
  alternates: { canonical: "/plans" },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function PlansPage({ searchParams }: PageProps<"/plans">) {
  const { q } = await searchParams;

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.hero}>
        <Breadcrumb align="center" items={[{ label: "Home", href: "/" }, { label: "All plans" }]} />
        <h1 className={`display ${styles.title}`}>
          All plans,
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
          <Link href="/contact" className={CtaBanner.primary}>
            Contact us
          </Link>
          <Link href="/devices" className={CtaBanner.ghost}>
            Check my phone
          </Link>
        </CtaBanner>
      </div>
    </div>
  );
}
