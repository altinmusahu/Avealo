import type { ReactNode } from "react";
import { CookieSettingsButton } from "@/components/consent/CookieConsent";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { ListIcon, Lock, Shield } from "@/components/ui/icons";
import { COMPANY } from "@/lib/company";
import { rich } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { getMessages, getUnits } from "@/lib/i18n/server";
import { LEGAL_UPDATED } from "@/lib/legal-dates";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { pageMetadata, pageSeo } from "@/lib/seo";

/** The words are in the language files, under "privacy": keep every language in step, and the date in lib/legal-dates.ts current. */
const UPDATED = LEGAL_UPDATED.privacy;

const HIGHLIGHT_ICONS = [<ListIcon key="collect" />, <Lock key="sell" />, <Shield key="control" />];

export const generateMetadata = () => pageMetadata("privacy");

export default async function PrivacyPolicyPage() {
  const [{ privacy: t, cookies }, u] = await Promise.all([getMessages(), getUnits()]);

  /** A paragraph's bold words, cookie names and links, and the company's details. */
  const text = (template: string) =>
    rich(
      template,
      {
        strong: (inner) => <strong>{inner}</strong>,
        code: (inner) => <code>{inner}</code>,
        link: (inner) => <Link href={`${ROUTES.account}settings/`}>{inner}</Link>,
      },
      { ...COMPANY, accept: cookies.accept },
    );
  const list = (items: string[]) => (
    <ul>
      {items.map((item) => (
        <li key={item}>{text(item)}</li>
      ))}
    </ul>
  );
  const [beforeButton, afterButton] = t.cookies.change.split("{button}");

  const sections: LegalSection[] = [
    { id: "who-we-are", title: t.who.title, body: paragraphs(text(t.who.operator), t.who.law) },
    {
      id: "what-we-collect",
      title: t.collect.title,
      body: (
        <>
          <table>
            <thead>
              <tr>
                <th scope="col">{t.collect.category}</th>
                <th scope="col">{t.collect.examples}</th>
              </tr>
            </thead>
            <tbody>
              {t.collect.rows.map(({ category, examples }) => (
                <tr key={category}>
                  <td>{category}</td>
                  <td>{examples}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{t.collect.notCollected}</p>
        </>
      ),
    },
    { id: "how-we-use-it", title: t.use.title, body: list(t.use.items) },
    { id: "legal-bases", title: t.bases.title, body: paragraphs(text(t.bases.body)) },
    {
      id: "who-we-share-it-with",
      title: t.share.title,
      body: (
        <>
          <p>{t.share.intro}</p>
          {list(t.share.items)}
          <p>{t.share.never}</p>
        </>
      ),
    },
    { id: "international-transfers", title: t.transfers.title, body: paragraphs(t.transfers.body) },
    { id: "how-long-we-keep-it", title: t.keep.title, body: list(t.keep.items) },
    { id: "your-rights", title: t.rights.title, body: paragraphs(text(t.rights.body)) },
    {
      id: "cookies",
      title: t.cookies.title,
      body: paragraphs(
        text(t.cookies.necessary),
        text(t.cookies.analytics),
        <>
          {beforeButton}
          <CookieSettingsButton />
          {afterButton}
        </>,
      ),
    },
    { id: "security", title: t.security.title, body: paragraphs(t.security.body) },
    { id: "children", title: t.children.title, body: paragraphs(t.children.body) },
    { id: "changes-and-contact", title: t.changes.title, body: paragraphs(t.changes.body, text(t.changes.questions)) },
  ];

  return (
    <>
      <JsonLd
        data={await webPageSchema({
          type: "WebPage",
          name: t.name,
          description: (await pageSeo("privacy")).description,
          path: ROUTES.privacy,
        })}
      />
      <LegalPage
        title={t.title}
        meta={t.meta.replace("{date}", u.longDate(UPDATED))}
        highlights={t.highlights.map((item, index) => ({ ...item, icon: HIGHLIGHT_ICONS[index] }))}
        sections={sections}
      />
    </>
  );
}

function paragraphs(...items: ReactNode[]) {
  return items.map((item, index) => <p key={index}>{item}</p>);
}
