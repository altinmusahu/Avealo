import type { Metadata } from "next";
import { Plane } from "@/components/ui/icons";
import { rich } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { getMessages } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/layout/not-found.module.css";

export async function notFoundMetadata(): Promise<Metadata> {
  const { notFound } = await getMessages();
  return { title: notFound.metaTitle };
}

/** The 404, inside whichever layout the missing page belongs to. */
export async function NotFoundPage() {
  const { notFound: t } = await getMessages();
  return (
    <div className={styles.page}>
      <div className={`container ${styles.inner}`}>
        <p className={styles.route} aria-hidden="true">
          <Plane className={styles.plane} width={22} height={22} />
        </p>
        <p className={styles.eyebrow}>{t.eyebrow}</p>
        <h1 className={`display ${styles.title}`}>
          {rich(t.title, { accent: (text) => <span className={styles.accent}>{text}</span> })}
        </h1>
        <p className={styles.body}>{t.body}</p>
        <div className={styles.actions}>
          <Link href={ROUTES.home} className="btn">{t.home}</Link>
          <Link href={ROUTES.destinations} className={`btn ${styles.ghost}`}>{t.destinations}</Link>
          <Link href={ROUTES.contact} className={styles.help}>{t.help}</Link>
        </div>
      </div>
    </div>
  );
}
