import { Link } from "@/lib/i18n/navigation";
import { PageMessages } from "@/components/i18n/PageMessages";
import { HelpCentre } from "@/components/help/HelpCentre";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { HELP_ARTICLES, HELP_TOPICS } from "@/lib/help";
import { rich } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import { faqSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import styles from "@/styles/help/help-page.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const generateMetadata = () => pageMetadata("faq");

export default async function FaqPage({ searchParams }: PageProps<"/[lang]/faq">) {
  // Deep links from plan pages and emails: /faq/?article=no-internet or /faq/?topic=installing
  const [{ topic, article }, { help: t, ui }] = await Promise.all([searchParams, getMessages()]);
  const initialTopic = HELP_TOPICS.find((item) => item.id === topic)?.id;
  return (
    <div className={`container ${page.page} ${styles.narrow}`}>
      <JsonLd data={faqSchema(HELP_ARTICLES.map(({ id }) => t.items[id]))} />
      <header className={page.hero}>
        <Breadcrumb
          align="center"
          items={[
            { label: ui.home, href: ROUTES.home },
            { label: t.crumb, href: ROUTES.faq },
          ]}
        />
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className={`display ${page.title}`}>
          {rich(t.title, { accent: (text) => <span className="accent">{text}</span> })}
        </h1>
      </header>

      <PageMessages namespaces={["help"]}>
        <HelpCentre
          initialTopic={initialTopic}
          initialArticle={typeof article === "string" ? article : undefined}
        />
      </PageMessages>

      <div className={styles.support}>
        <section className={`${styles.supportCard} ${styles.supportBlue}`} aria-labelledby="stuck-title">
          <h2 id="stuck-title">{t.stuck.title}</h2>
          <p>{t.stuck.body}</p>
          <Link href={ROUTES.contact} className="btn btn--sm">
            {t.stuck.contact}
          </Link>
        </section>
        <section className={styles.supportCard} aria-labelledby="phone-title">
          <h2 id="phone-title">{t.phone.title}</h2>
          <p>{t.phone.body}</p>
          <Link href={ROUTES.devices} className={`btn btn--sm ${styles.softButton}`}>
            {t.phone.link}
          </Link>
        </section>
      </div>
    </div>
  );
}
