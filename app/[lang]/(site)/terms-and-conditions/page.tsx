import type { ReactNode } from "react";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { COMPANY } from "@/lib/company";
import { rich } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { getMessages, getUnits } from "@/lib/i18n/server";
import { LEGAL_UPDATED } from "@/lib/legal-dates";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { pageMetadata, pageSeo } from "@/lib/seo";
import styles from "@/styles/legal/legal-page.module.css";

/** The words are in the language files, under "terms": keep every language in step, and the date in lib/legal-dates.ts current. */
const UPDATED = LEGAL_UPDATED.terms;

export const generateMetadata = () => pageMetadata("terms");

export default async function TermsPage() {
  const [{ terms: t }, u] = await Promise.all([getMessages(), getUnits()]);

  /** A paragraph's bold words and its link, and the company's details. */
  const text = (template: string, href: string = ROUTES.privacy) =>
    rich(
      template,
      {
        strong: (inner) => <strong>{inner}</strong>,
        link: (inner) => <Link href={href}>{inner}</Link>,
      },
      COMPANY,
    );
  const paragraph = (content: ReactNode) => <p>{content}</p>;
  const list = (items: string[]) => (
    <ul>
      {items.map((item) => (
        <li key={item}>{text(item)}</li>
      ))}
    </ul>
  );

  const sections: LegalSection[] = [
    { id: "about-these-terms", title: t.about.title, body: paragraph(text(t.about.body)) },
    { id: "your-account", title: t.account.title, body: paragraph(t.account.body) },
    { id: "compatible-devices", title: t.devices.title, body: paragraph(text(t.devices.body, ROUTES.devices)) },
    { id: "buying-a-plan", title: t.buying.title, body: list(t.buying.items) },
    {
      id: "delivery-and-activation",
      title: t.delivery.title,
      body: (
        <>
          <p>{t.delivery.sent}</p>
          <p className={styles.note}>{text(t.delivery.once)}</p>
          <p>{text(t.delivery.validity)}</p>
        </>
      ),
    },
    { id: "coverage-and-data", title: t.coverage.title, body: paragraph(t.coverage.body) },
    { id: "top-ups", title: t.topUps.title, body: paragraph(t.topUps.body) },
    {
      id: "cancellations-and-refunds",
      title: t.refunds.title,
      body: (
        <>
          {list(t.refunds.items)}
          <p className={styles.note}>{t.refunds.withdrawal}</p>
        </>
      ),
    },
    { id: "acceptable-use", title: t.use.title, body: paragraph(t.use.body) },
    { id: "liability", title: t.liability.title, body: paragraph(t.liability.body) },
    { id: "changes", title: t.changes.title, body: paragraph(t.changes.body) },
    {
      id: "law-and-contact",
      title: t.law.title,
      body: (
        <>
          <p>{text(t.law.body)}</p>
          <p>{text(t.law.questions, ROUTES.contact)}</p>
        </>
      ),
    },
  ];

  return (
    <>
      <JsonLd
        data={await webPageSchema({
          type: "WebPage",
          name: t.name,
          description: (await pageSeo("terms")).description,
          path: ROUTES.terms,
        })}
      />
      <LegalPage
        title={t.title}
        meta={t.meta.replace("{date}", u.longDate(UPDATED))}
        highlights={t.highlights.map((item, index) => ({ ...item, step: index + 1 }))}
        sections={sections}
      />
    </>
  );
}
