import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact/ContactForm";
import { Chat, HelpCircle, Mail } from "@/components/ui/icons";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/contact/contact.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const metadata: Metadata = {
  title: "Contact · Avealo",
  description: "Questions before you buy, trouble installing, or a refund request — talk to the Avealo team.",
};

export default async function ContactPage() {
  const session = await getCurrentSession();

  return (
    <div className={`container ${page.page} ${styles.layout}`}>
      <div className={styles.intro}>
        <p className="eyebrow">Contact</p>
        <h1 className={`display ${styles.title}`}>
          We’re here,
          <br />
          <span className="accent">wherever you land.</span>
        </h1>
        <p className={styles.lede}>
          Questions before you buy, trouble installing, or a refund request. Our team replies within
          [RESPONSE TIME].
        </p>

        <ul className={styles.channels}>
          <li className={styles.channel}>
            <span className={styles.channelIcon} data-tone="blue" aria-hidden="true">
              <Mail />
            </span>
            <span>
              <strong>Email</strong>
              <span>[SUPPORT EMAIL]</span>
            </span>
          </li>
          <li className={styles.channel}>
            <span className={styles.channelIcon} data-tone="navy" aria-hidden="true">
              <Chat />
            </span>
            <span>
              <strong>Chat in the app</strong>
              <span>Help › Message us</span>
            </span>
          </li>
          <li>
            <Link href="/help" className={styles.channel}>
              <span className={styles.channelIcon} data-tone="soft" aria-hidden="true">
                <HelpCircle />
              </span>
              <span>
                <strong>Help centre</strong>
                <span>Instant answers to common questions</span>
              </span>
            </Link>
          </li>
        </ul>

        <p className={styles.address}>
          Avealo · [COMPANY LEGAL NAME]
          <br />
          [REGISTERED ADDRESS]
        </p>
      </div>

      <ContactForm name={session?.user.name ?? undefined} email={session?.user.email} />
    </div>
  );
}
