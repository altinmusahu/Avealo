import Image from "next/image";
import { StoreBadges } from "@/components/marketing/StoreBadges";
import { appStoreLinks } from "@/lib/app-stores";
import { getMessages } from "@/lib/i18n/server";
import styles from "@/styles/marketing/app-promo.module.css";

export async function AppPromo() {
  const t = (await getMessages()).home.appPromo;
  return (
    <section className={`container ${styles.section}`} id="app" aria-labelledby="app-title">
      <div className={styles.banner}>
        <Image src="/images/backg.png" alt="" fill sizes="(max-width: 1200px) 100vw, 1100px" className={styles.photo} />
        <div className={styles.copy}>
          <h2 id="app-title">{t.title}</h2>
          <p>{t.body}</p>
          <StoreBadges links={appStoreLinks()} className={styles.stores} />
        </div>
      </div>
    </section>
  );
}
