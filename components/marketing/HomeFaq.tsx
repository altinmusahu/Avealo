import { Link } from "@/lib/i18n/navigation";
import { rich } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/marketing/home-faq.module.css";

export async function HomeFaq() {
  const t = (await getMessages()).home.faq;
  return (
    <section className={`container ${styles.section}`} id="faq" aria-labelledby="faq-title">
      <div className={styles.intro}>
        <h2 id="faq-title">{t.title}</h2>
        <Link href={ROUTES.faq} className={styles.contact}>
          {t.seeAll}
        </Link>
      </div>
      <div className={styles.list}>
        {t.items.map((item, index) => (
          <details key={item.question} name="home-faq" className={styles.item} open={index === 0}>
            <summary>
              {item.question}
              <span className={styles.toggle} aria-hidden="true" />
            </summary>
            <p>{rich(item.answer, { link: (text) => <Link href={ROUTES.devices}>{text}</Link> })}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
