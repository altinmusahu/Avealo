import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { EsimCard } from "@/components/account/EsimCards";
import { getEsims } from "@/server/modules/orders/account.queries";
import { describePlan, formatDate } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/pages/esims.module.css";

export const metadata: Metadata = { title: "My eSIMs" };

const CURRENT = new Set(["ACTIVE", "READY", "PROVISIONING"]);

export default async function EsimsPage() {
  const user = await requireAccountUser("/account/esims");
  const esims = await getEsims(user.id);
  const current = esims.filter((esim) => CURRENT.has(esim.status));
  const past = esims.filter((esim) => !CURRENT.has(esim.status));

  return (
    <main className={`container ${styles.page}`}>
      <h1 className={styles.title}>
        <span className="display">My</span> <span className="accent">eSIMs</span>
      </h1>

      {current.length === 0 ? (
        <section className={styles.empty}>
          <h2>No eSIMs yet</h2>
          <p>Pick a destination and your eSIM arrives in under a minute.</p>
          <Link href={ROUTES.destinations} className="btn btn--primary btn--sm">
            Buy an eSIM
          </Link>
        </section>
      ) : (
        <section className={styles.grid} aria-label="Current eSIMs">
          {current.map((esim) => (
            <EsimCard key={esim.id} esim={esim} />
          ))}
        </section>
      )}

      {past.length > 0 && (
        <section className={styles.past} aria-labelledby="past-title">
          <h2 id="past-title" className={styles.pastTitle}>
            Past eSIMs
          </h2>
          <ul className={styles.pastList}>
            {past.map((esim) => (
              <li key={esim.id}>
                <Link href={`/account/esims/${esim.id}`} className={styles.pastRow}>
                  <span className={styles.tile} data-tone={esim.tone} aria-hidden="true">
                    {esim.code}
                  </span>
                  <span className={styles.pastText}>
                    <strong>{esim.countryName}</strong>
                    <span>{describePlan(esim.planName, esim.dataTotalMb, esim.validityDays)}</span>
                  </span>
                  <Badge tone="neutral">{esim.status === "DEPLETED" ? "Used up" : "Expired"}</Badge>
                  {esim.expiresAt && (
                    <span className={styles.pastDate}>Ended {formatDate(esim.expiresAt)}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
