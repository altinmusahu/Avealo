import { Link } from "@/lib/i18n/navigation";
import { PageMessages } from "@/components/i18n/PageMessages";
import { ContactForm } from "@/components/contact/ContactForm";
import { COMPANY } from "@/lib/company";
import { CONTACT_TOPICS } from "@/lib/help";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { OpenChatButton } from "@/components/support/OpenChatButton";
import { Chat, HelpCircle, Mail, WhatsApp } from "@/components/ui/icons";
import { getMessages } from "@/lib/i18n/server";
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
  const [session, { topic }, { contact: t, ui }] = await Promise.all([getOptionalSession(), searchParams, getMessages()]);
  const initialTopic = CONTACT_TOPICS.find((id) => id === topic);
  const whatsapp = whatsappNumber();

  return (
    <div className={`container ${page.page} ${styles.layout}`}>
      <JsonLd
        data={await webPageSchema({ type: "ContactPage", name: t.schemaName, description: (await pageSeo("contact")).description, path: ROUTES.contact })}
      />
      <div className={styles.intro}>
        <Breadcrumb
          items={[
            { label: ui.home, href: ROUTES.home },
            { label: t.crumb, href: ROUTES.contact },
          ]}
        />
        <p className="eyebrow">{t.crumb}</p>
        <h1 className={`display ${styles.title}`}>
          {t.title}
          <br />
          <span className="accent">{t.titleAccent}</span>
        </h1>
        <p className={styles.lede}>
          {t.lead}
        </p>

        <ul className={styles.channels}>
          <li className={styles.channel}>
            <span className={styles.channelIcon} data-tone="blue" aria-hidden="true">
              <Mail />
            </span>
            <span>
              <strong>{t.email}</strong>
              <span>{COMPANY.email}</span>
            </span>
          </li>
          <li>
            <OpenChatButton className={styles.channel}>
              <span className={styles.channelIcon} aria-hidden="true">
                <Chat />
              </span>
              <span>
                <strong>{t.liveChat}</strong>
                <span>{t.liveChatHint}</span>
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
                  <span dir="ltr">+{whatsapp}</span>
                </span>
              </a>
            </li>
          )}
          <li className={styles.channel}>
            <span className={styles.channelIcon} data-tone="navy" aria-hidden="true">
              <Chat />
            </span>
            <span>
              <strong>{t.appChat}</strong>
              <span>{t.appChatHint}</span>
            </span>
          </li>
          <li>
            <Link href={ROUTES.faq} className={styles.channel}>
              <span className={styles.channelIcon} data-tone="soft" aria-hidden="true">
                <HelpCircle />
              </span>
              <span>
                <strong>{t.faq}</strong>
                <span>{t.faqHint}</span>
              </span>
            </Link>
          </li>
        </ul>

        <p className={styles.address}>
          Avealo · Avealo eSIM
          <br />
          <span dir="ltr">{COMPANY.address}</span>
        </p>
      </div>

      <PageMessages namespaces={["contactForm"]}>
        <ContactForm name={session?.user.name ?? undefined} email={session?.user.email} topic={initialTopic} />
      </PageMessages>
    </div>
  );
}
