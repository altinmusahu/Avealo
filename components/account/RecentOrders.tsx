import Link from "next/link";
import type { OrderStatus } from "@/lib/generated/prisma/enums";
import type { OrderSummary } from "@/lib/account/types";
import { formatDate, formatMoney } from "@/lib/format";
import { Badge, type BadgeTone } from "./Badge";
import styles from "./RecentOrders.module.css";

const STATUS: Record<OrderStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Pending", tone: "yellow" },
  PAID: { label: "Paid", tone: "green" },
  FULFILLED: { label: "Fulfilled", tone: "green" },
  PARTIALLY_FULFILLED: { label: "Partly fulfilled", tone: "yellow" },
  FAILED: { label: "Failed", tone: "red" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
  PARTIALLY_REFUNDED: { label: "Partly refunded", tone: "neutral" },
};

export function RecentOrders({ orders }: { orders: OrderSummary[] }) {
  return (
    <section className={styles.card} aria-labelledby="recent-orders-title">
      <header className={styles.header}>
        <h2 id="recent-orders-title" className={styles.title}>
          Recent orders
        </h2>
        <Link href="/account/orders" className={styles.viewAll}>
          View all
        </Link>
      </header>

      {orders.length === 0 ? (
        <p className={styles.empty}>No orders yet — your first eSIM will show up here.</p>
      ) : (
        <div className={styles.scroller}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Date</th>
                <th scope="col">Item</th>
                <th scope="col">Status</th>
                <th scope="col" className={styles.right}>
                  Total
                </th>
                <th scope="col">
                  <span className="visually-hidden">Receipt</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const status = STATUS[order.status];
                return (
                  <tr key={order.id}>
                    <td className={styles.number}>{order.orderNumber}</td>
                    <td className={styles.muted}>{formatDate(order.createdAt)}</td>
                    <td>{order.item}</td>
                    <td>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                    <td className={`${styles.right} ${styles.total}`}>
                      {formatMoney(order.totalMinor, order.currency)}
                    </td>
                    <td className={styles.right}>
                      <Link href={`/account/orders/${order.id}/receipt`} className={styles.receipt}>
                        Receipt
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
