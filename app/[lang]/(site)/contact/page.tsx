import { Link } from "@/lib/i18n/navigation";
import { ContactForm } from "@/components/contact/ContactForm";
import { CONTACT_TOPICS } from "@/lib/help";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { OpenChatButton } from "@/components/support/OpenChatButton";
import { Chat, HelpCircle, Mail, WhatsApp } from "@/components/ui/icons";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { whatsappNumber } from "@/lib/support";
import { pageMetadata, pageSeo } from "@/lib/seo";
import { getOptionalSession } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/contact/contact.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const generateMetadata = () => pageMetadata("contact");

export default async function ContactPage({ searchParams }: PageProps<"/[lang]/contact">) {
  // Help links open the form with the right topic already selected: /contact/?topic=no-connection
  const [session, { topic }] = await Promise.all([getOptionalSession(), searchParams]);
  const initialTopic = CONTACT_TOPICS.find((t) => t.value === topic)?.value;
  const whatsapp = whatsappNumber();

  return (
    <div className={`container ${page.page} ${styles.layout}`}>
      <JsonLd
        data={webPageSchema({ type: "ContactPage", name: "Contact Avealo", description: (await pageSeo("contact")).description, path: ROUTES.contact })}
      />
      <div className={styles.intro}>
        <Breadcrumb
          items={[
            { label: "Home", href: ROUTES.home },
            { label: "Contact", href: ROUTES.contact },
          ]}
        />
        <p className="eyebrow">Contact</p>
        <h1 className={`display ${styles.title}`}>
          We’re here,
          <br />
          <span className="accent">wherever you land.</span>
        </h1>
        <p className={styles.lede}>
          Questions before you buy, trouble installing, or a refund request. Our team replies within minutes.
        </p>

        <ul className={styles.channels}>
          <li className={styles.channel}>
            <span className={styles.channelIcon} data-tone="blue" aria-hidden="true">
              <Mail />
            </span>
            <span>
              <strong>Email</strong>
              <span>info@avealo.com</span>
            </span>
          </li>
          <li>
            <OpenChatButton className={styles.channel}>
              <span className={styles.channelIcon} aria-hidden="true">
                <Chat />
              </span>
              <span>
                <strong>Live chat</strong>
                <span>Chat with our team right here</span>
              </span>
            </OpenChatButton>
          </li>
          {whatsapp && (
            <li>
              <a className={styles.channel} href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
                <span className={styles.channelIcon} data-tone="whatsapp" aria-hidden="true">
                  <WhatsApp />
                </span>
                <span>
                  <strong>WhatsApp</strong>
                  <span>+{whatsapp}</span>
                </span>
              </a>
            </li>
          )}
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
            <Link href={ROUTES.faq} className={styles.channel}>
              <span className={styles.channelIcon} data-tone="soft" aria-hidden="true">
                <HelpCircle />
              </span>
              <span>
                <strong>FAQ</strong>
                <span>Instant answers to common questions</span>
              </span>
            </Link>
          </li>
        </ul>

        <p className={styles.address}>
          Avealo · Avealo eSIM
          <br />
          Eduard Lir 100, Kati 2, Nr. 3, 10000 Prishtine, Kosovo
        </p>
      </div>

      <ContactForm name={session?.user.name ?? undefined} email={session?.user.email} topic={initialTopic} />
    </div>
  );
}
