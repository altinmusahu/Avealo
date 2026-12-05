import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import QRCode from "qrcode";
import { AutoRefresh } from "@/components/checkout/AutoRefresh";
import { CopyButton } from "@/components/ui/CopyButton";
import { ToastProvider } from "@/components/ui/Toast";
import { ArrowRight, Check } from "@/components/ui/icons";
import { planLabel } from "@/lib/admin/labels";
import { db } from "@/lib/db";
import { FulfilmentStatus, OrderStatus } from "@/lib/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { checkoutService } from "@/server/container";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/checkout/success.module.css";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };

/** How long the page keeps checking for a slowly allocated eSIM before suggesting My eSIMs. */
const MAX_WAIT_MS = 10 * 60 * 1000;

export default async function CheckoutSuccessPage({ searchParams }: PageProps<"/[lang]/checkout/success">) {
  const { session_id: sessionParam, order: orderParam } = await searchParams;
  const sessionId = typeof sessionParam === "string" && /^cs_[A-Za-z0-9_]+$/.test(sessionParam) ? sessionParam : null;
  // Test checkouts (no payment provider) link straight to the order.
  const orderId = typeof orderParam === "string" && /^[a-z0-9]{10,40}$/.test(orderParam) ? orderParam : null;
  const user = await requireAccountUser(
    `/checkout/success/?${new URLSearchParams(sessionId ? { session_id: sessionId } : { order: orderId ?? "" })}`,
  );

  let result: { state: "paid" | "unpaid"; orderId: string };
  if (sessionId) {
    // Confirms with Stripe directly, so this works even before (or without) the webhook.
    const confirmed = await checkoutService.confirmPayment(sessionId).catch((error: Error) => error);
    if (confirmed instanceof Error) {
      console.error(confirmed);
      return <Problem title="We couldn’t confirm your payment yet" retry />;
    }
    result = confirmed;
  } else if (orderId) {
    const own = await db.order.findFirst({ where: { id: orderId, userId: user.id }, select: { status: true } });
    if (!own) return <Problem title="We couldn’t find that order" />;
    result = { state: own.status === OrderStatus.PENDING || own.status === OrderStatus.CANCELLED ? "unpaid" : "paid", orderId };
  } else {
    return <Problem title="We couldn’t find that order" />;
  }

  const owned = await db.order.count({ where: { id: result.orderId, userId: user.id } });
  if (owned > 0) await checkoutService.syncOrder(result.orderId).catch(console.error);

  const order = await db.order.findFirst({
    where: { id: result.orderId, userId: user.id },
    select: {
      orderNumber: true,
      status: true,
      totalMinor: true,
      currency: true,
      createdAt: true,
      items: {
        select: {
          status: true,
          plan: { select: planSummarySelect },
          esim: { select: { id: true, iccid: true, lpaString: true } },
        },
      },
    },
  });
  if (!order) return <Problem title="We couldn’t find that order" />;

  if (result.state === "unpaid") {
    return (
      <Problem title="Your payment hasn’t gone through" body="You haven’t been charged. You can go back and try again.">
        <AutoRefresh everyMs={5000} />
      </Problem>
    );
  }

  const item = order.items[0];
  const label = item ? planLabel(item.plan) : "eSIM";
  const esim = item?.esim;
  const failed = order.status === OrderStatus.FAILED || item?.status === FulfilmentStatus.FAILED;
  const waitedTooLong = Date.now() - order.createdAt.getTime() > MAX_WAIT_MS;

  return (
    <main className={`container ${styles.page}`}>
      <div className={styles.card}>
        {esim ? (
          <>
            <span className={styles.badge} data-tone="ok">
              <Check width={28} height={28} />
            </span>
            <h1>You’re all set!</h1>
            <p className={styles.lead}>
              Payment received and your <strong>{label}</strong> eSIM is ready. We’ve also emailed it to you.
            </p>
            <InstallBlock lpa={esim.lpaString} />
            <div className={styles.actions}>
              <Link href={`/account/esims/${esim.id}`} className="btn btn--primary">
                Open in My eSIMs <ArrowRight />
              </Link>
              <Link href={`${ROUTES.faq}?article=qr-wont-scan`} className="btn btn--soft">
                Installation help
              </Link>
            </div>
          </>
        ) : failed ? (
          <>
            <span className={styles.badge} data-tone="error">!</span>
            <h1>We couldn’t issue your eSIM</h1>
            <p className={styles.lead}>
              Your payment went through, but our network partner couldn’t create the eSIM. Our team has been alerted
              and will issue it or refund you in full. You don’t need to do anything.
            </p>
            <div className={styles.actions}>
              <Link href={`${ROUTES.contact}?topic=billing`} className="btn btn--primary">
                Contact support
              </Link>
            </div>
          </>
        ) : (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            <h1>Preparing your eSIM…</h1>
            <p className={styles.lead} role="status">
              Payment received. Our network partner is creating your <strong>{label}</strong> eSIM, which usually takes
              a few seconds and at busy times a few minutes. This page updates by itself.
            </p>
            {waitedTooLong ? (
              <p className={styles.lead}>
                It’s taking longer than usual. We’ll email you the moment it’s ready, and it will appear in{" "}
                <Link href="/account/esims">My eSIMs</Link>.
              </p>
            ) : (
              <AutoRefresh everyMs={4000} />
            )}
          </>
        )}

        <dl className={styles.meta}>
          <div>
            <dt>Order</dt>
            <dd>{order.orderNumber}</dd>
          </div>
          <div>
            <dt>Paid</dt>
            <dd>{formatMoney(order.totalMinor, order.currency)}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}

/** QR code plus one-tap install links (iOS 17.4+, Android 12+) and the manual code. */
async function InstallBlock({ lpa }: { lpa: string }) {
  const qrSvg = await QRCode.toString(lpa, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0b1324", light: "#ffffff00" },
  });
  const carddata = encodeURIComponent(lpa);
  return (
    <div className={styles.install}>
      {/* Markup generated by the qrcode library from the LPA string. */}
      <div className={styles.qr} role="img" aria-label="eSIM QR code" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <div className={styles.installText}>
        <p>
          <strong>On another phone or a computer?</strong> Scan this QR code with the phone you’re travelling with.
        </p>
        <p>
          <strong>On your travel phone right now?</strong> Tap to install:
        </p>
        <div className={styles.oneTap}>
          <a href={`https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${carddata}`}>Install on iPhone</a>
          <a href={`https://esimsetup.android.com/esim_qrcode_provisioning?carddata=${carddata}`}>Install on Android</a>
        </div>
        {/* A div, not a <p>: the toast provider renders its own <div>, which a <p> can't contain. */}
        <div className={styles.code}>
          <span>Manual code</span>
          <code>{lpa}</code>
          <ToastProvider>
            <CopyButton value={lpa} label="Copy" />
          </ToastProvider>
        </div>
      </div>
    </div>
  );
}

function Problem({
  title,
  body = "If you were charged, your order is safe. It will appear in My eSIMs shortly.",
  retry = false,
  children,
}: {
  title: string;
  body?: string;
  retry?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <main className={`container ${styles.page}`}>
      <div className={styles.card}>
        <span className={styles.badge} data-tone="error">!</span>
        <h1>{title}</h1>
        <p className={styles.lead}>{body}</p>
        {retry && <AutoRefresh everyMs={5000} />}
        {children}
        <div className={styles.actions}>
          <Link href="/account/esims" className="btn btn--primary">
            Go to My eSIMs
          </Link>
          <Link href={`${ROUTES.contact}?topic=billing`} className="btn btn--soft">
            Contact support
          </Link>
        </div>
      </div>
    </main>
  );
}
