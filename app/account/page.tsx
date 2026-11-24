import type { Metadata } from "next";
import { EsimCard } from "@/components/account/EsimCards";
import { RecentOrders } from "@/components/account/RecentOrders";
import { TripSearch } from "@/components/account/TripSearch";
import { getAccountOverview } from "@/server/modules/orders/account.queries";
import { formatToday } from "@/lib/format";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/pages/account-overview.module.css";

export const metadata: Metadata = { title: "Overview" };

export default async function AccountPage() {
  const user = await requireAccountUser();
  const { esims, recentOrders, popularDestinations } = await getAccountOverview(user.id);
  const firstName = user.name?.split(" ")[0] ?? "traveler";

  return (
    <main className={`container ${styles.page}`}>
      <p className={styles.date}>{formatToday()}</p>
      <h1 className={styles.title}>
        <span className="display">Hi, {firstName}.</span>{" "}
        <span className="accent">where to next?</span>
      </h1>

      {esims.length > 0 && (
        <section className={styles.esims} aria-label="Your eSIMs">
          {esims.map((esim) => (
            <EsimCard key={esim.id} esim={esim} />
          ))}
        </section>
      )}

      <TripSearch destinations={popularDestinations} />
      <RecentOrders orders={recentOrders} />
    </main>
  );
}
