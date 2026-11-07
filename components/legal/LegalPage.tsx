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
export function LegalPage({
  title,
  accent,
  meta,
  highlights,
  sections,
}: {
  title: string;
  /** The gradient word at the end of the headline ("policy", "conditions"). */
  accent: string;
  meta: string;
  highlights: LegalHighlight[];
  sections: LegalSection[];
}) {
  const number = (index: number) => String(index + 1).padStart(2, "0");
  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.header}>
        <p className="eyebrow">Legal</p>
        <h1 className={styles.title}>
          {title} <span className="accent">{accent}</span>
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
        <nav className={styles.toc} aria-label="On this page">
          <p>On this page</p>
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
