import { Link } from "@/lib/i18n/navigation";
import { HelpCentre } from "@/components/help/HelpCentre";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { HELP_ARTICLES, HELP_TOPICS } from "@/lib/help";
import { ROUTES } from "@/lib/routes";
import { faqSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import styles from "@/styles/help/help-page.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const generateMetadata = () => pageMetadata("faq");

export default async function FaqPage({ searchParams }: PageProps<"/[lang]/faq">) {
  // Deep links from plan pages and emails: /faq/?article=no-internet or /faq/?topic=installing
  const { topic, article } = await searchParams;
  const initialTopic = HELP_TOPICS.find((t) => t.id === topic)?.id;
  return (
    <div className={`container ${page.page} ${styles.narrow}`}>
      <JsonLd data={faqSchema(HELP_ARTICLES)} />
      <header className={page.hero}>
        <Breadcrumb
          align="center"
          items={[
            { label: "Home", href: ROUTES.home },
            { label: "FAQ", href: ROUTES.faq },
          ]}
        />
        <p className="eyebrow">Frequently asked questions</p>
        <h1 className={`display ${page.title}`}>
          How can we <span className="accent">help?</span>
        </h1>
      </header>

      <HelpCentre
        initialTopic={initialTopic}
        initialArticle={typeof article === "string" ? article : undefined}
      />

      <div className={styles.support}>
        <section className={`${styles.supportCard} ${styles.supportBlue}`} aria-labelledby="stuck-title">
          <h2 id="stuck-title">Still stuck?</h2>
          <p>Send us your order number and we’ll sort it out. Replies within minutes.</p>
          <Link href={ROUTES.contact} className="btn btn--sm">
            Contact support
          </Link>
        </section>
        <section className={styles.supportCard} aria-labelledby="phone-title">
          <h2 id="phone-title">Check your phone first</h2>
          <p>Most install problems come from a phone that’s carrier-locked or not eSIM-ready.</p>
          <Link href={ROUTES.devices} className={`btn btn--sm ${styles.softButton}`}>
            See compatible devices
          </Link>
        </section>
      </div>
    </div>
  );
}
