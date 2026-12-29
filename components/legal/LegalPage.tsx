import { rich } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import styles from "@/styles/legal/legal-page.module.css";

export type LegalHighlight = {
  /** An icon, or a step number shown in a navy square. */
  icon?: React.ReactNode;
  step?: number;
  title: string;
  body: string;
};

export type LegalSection = { id: string; title: string; body: React.ReactNode };

/** Shared layout for the privacy policy and the terms: intro cards, sticky contents, numbered sections. */
export async function LegalPage({
  title,
  meta,
  highlights,
  sections,
}: {
  /** The word in <accent>…</accent> gets the gradient: "Privacy <accent>policy</accent>". */
  title: string;
  meta: string;
  highlights: LegalHighlight[];
  sections: LegalSection[];
}) {
  const { legal: t } = await getMessages();
  const number = (index: number) => String(index + 1).padStart(2, "0");
  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className={styles.title}>
          {rich(title, { accent: (text) => <span className="accent">{text}</span> })}
        </h1>
        <p className={styles.meta}>{meta}</p>
      </header>

      <ul className={styles.highlights}>
        {highlights.map((item) => (
          <li key={item.title} data-step={item.step ? true : undefined}>
            <span className={styles.highlightIcon} aria-hidden="true">
              {item.step ?? item.icon}
            </span>
            <div>
              <strong>{item.title}</strong>
              <p>{item.body}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label={t.onThisPage}>
          <p>{t.onThisPage}</p>
          <ol>
            {sections.map((section, index) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>
                  <span>{number(index)}</span>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className={styles.body}>
          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`}>
                <span>{number(index)}</span>
                {section.title}
              </h2>
              {section.body}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
