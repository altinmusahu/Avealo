import type { Metadata } from "next";
import Link from "next/link";
import { HelpCentre } from "@/components/help/HelpCentre";
import styles from "@/styles/help/help-page.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const metadata: Metadata = {
  title: "Help centre · Avealo",
  description: "Answers about installing, using and topping up your Avealo eSIM.",
  alternates: { canonical: "/help" },
  robots: {
    index: false,
    follow: true,
  },
};

export default function HelpPage() {
  return (
    <div className={`container ${page.page} ${styles.narrow}`}>
      <header className={page.hero}>
        <p className="eyebrow">Help centre</p>
        <h1 className={`display ${page.title}`}>
          How can we <span className="accent">help?</span>
        </h1>
      </header>

      <HelpCentre />

      <div className={styles.support}>
        <section className={`${styles.supportCard} ${styles.supportBlue}`} aria-labelledby="stuck-title">
          <h2 id="stuck-title">Still stuck?</h2>
          <p>Send us your order number and we’ll sort it out. Replies within 2-3 hours.</p>
          <Link href="/contact" className="btn btn--sm">
            Contact support
          </Link>
        </section>
        <section className={styles.supportCard} aria-labelledby="phone-title">
          <h2 id="phone-title">Check your phone first</h2>
          <p>Most install problems come from a phone that’s carrier-locked or not eSIM-ready.</p>
          <Link href="/devices" className={`btn btn--sm ${styles.softButton}`}>
            See compatible devices
          </Link>
        </section>
      </div>
    </div>
  );
}
