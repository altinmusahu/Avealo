import type { Metadata } from "next";
import { ActionButton } from "@/components/admin/actions";
import { CouponForm } from "@/components/admin/forms";
import { Empty, PageHeader, StatusPill } from "@/components/admin/ui";
import { formatMoneyWhole } from "@/lib/admin/labels";
import { formatDate } from "@/lib/format";
import { adminCouponsService } from "@/server/container";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/admin/coupons.module.css";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Coupons" };

export default async function AdminCouponsPage() {
  await requireAdminPage();
  const coupons = await adminCouponsService.list();
  const now = new Date();

  return (
    <>
      <PageHeader title="Coupons" />
      <div className={styles.layout}>
        {coupons.length === 0 ? (
          <div className={ui.card}>
            <Empty>No coupons yet — create the first one.</Empty>
          </div>
        ) : (
          <div className={styles.grid}>
            {coupons.map((coupon) => {
              const isPercent = coupon.percentOff !== null;
              const ratio = coupon.maxRedemptions ? Math.min(1, coupon.redeemed / coupon.maxRedemptions) : null;
              const expired = coupon.expiresAt && coupon.expiresAt <= now;
              return (
                <article
                  key={coupon.id}
                  className={styles.coupon}
                  data-variant={isPercent ? "percent" : "amount"}
                  data-state={coupon.state}
                >
                  <div className={styles.stub}>
                    <strong>{isPercent ? `${coupon.percentOff}%` : formatMoneyWhole(coupon.amountOffMinor ?? 0, "EUR")}</strong>
                    <small>OFF</small>
                  </div>
                  <div className={styles.body}>
                    <div className={styles.top}>
                      <span className={styles.code}>{coupon.code}</span>
                      <StatusPill status={coupon.state} tone={coupon.state === "ACTIVE" ? "green" : undefined} />
                    </div>
                    <div className={styles.redeemed}>
                      Redeemed
                      <strong>
                        {coupon.redeemed.toLocaleString("en-GB")}
                        {coupon.maxRedemptions ? ` / ${coupon.maxRedemptions.toLocaleString("en-GB")}` : " · no limit"}
                      </strong>
                    </div>
                    <div className={ui.bar}>
                      <span
                        style={{
                          width: `${(ratio ?? Math.min(1, coupon.redeemed / 2000)) * 100}%`,
                          ["--bar" as string]: coupon.state === "ACTIVE" ? "var(--brand)" : "#a3a8c3",
                        }}
                      />
                    </div>
                    <div className={styles.foot}>
                      <span>
                        {coupon.expiresAt ? `${expired ? "Expired" : "Expires"} ${formatDate(coupon.expiresAt)}` : "No expiry"}
                      </span>
                      {coupon.state === "ACTIVE" && (
                        <ActionButton
                          endpoint={`/admin/coupons/${coupon.id}/expire`}
                          variant="link"
                          success={`${coupon.code} ended`}
                          confirm={{
                            title: `End ${coupon.code} now?`,
                            text: "Customers can no longer use this code. Orders that already used it keep their discount.",
                            action: "End coupon",
                          }}
                        >
                          End now
                        </ActionButton>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <aside className={ui.card}>
          <h2 className={ui.cardTitle} style={{ marginBottom: 14 }}>
            New coupon
          </h2>
          <CouponForm />
        </aside>
      </div>
    </>
  );
}
