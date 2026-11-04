import styles from "@/styles/ui/accordion.module.css";

type AccordionItem = {
  id: string;
  title: string;
  /** Small label above the title, e.g. a help topic. */
  eyebrow?: string;
  body: React.ReactNode;
};

/**
 * Native <details> rows. Sharing a `name` makes them exclusive (opening one
 * closes the others) without any JavaScript.
 */
export function Accordion({
  name,
  items,
  defaultOpen,
  variant = "lines",
}: {
  name: string;
  items: AccordionItem[];
  defaultOpen?: string;
  /** "lines": rows split by rules (FAQ). "cards": each row is a card (help centre). */
  variant?: "lines" | "cards";
}) {
  return (
    <div className={styles.list} data-variant={variant}>
      {items.map((item) => (
        <details key={item.id} id={item.id} name={name} className={styles.item} open={item.id === defaultOpen}>
          <summary className={styles.summary}>
            <span className={styles.heading}>
              {item.eyebrow && <span className={styles.eyebrow}>{item.eyebrow}</span>}
              <span className={styles.title}>{item.title}</span>
            </span>
            <span className={styles.toggle} aria-hidden="true" />
          </summary>
          <div className={styles.body}>{item.body}</div>
        </details>
      ))}
    </div>
  );
}
