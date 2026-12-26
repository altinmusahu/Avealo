import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import QRCode from "qrcode";
import { AutoRefresh } from "@/components/checkout/AutoRefresh";
import { CopyButton } from "@/components/ui/CopyButton";
import { ToastProvider } from "@/components/ui/Toast";
import { ArrowRight, Check } from "@/components/ui/icons";
import { dataLabel, planLabel } from "@/lib/admin/labels";
import { db } from "@/lib/db";
import { FulfilmentStatus, OrderItemType, OrderStatus } from "@/lib/generated/prisma/enums";
import { formatMoney } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { checkoutService } from "@/server/container";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { getOptionalSession, requireAccountUser } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/checkout/success.module.css";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };

/** How long the page keeps checking for a slowly allocated eSIM before suggesting My eSIMs. */
const MAX_WAIT_MS = 10 * 60 * 1000;

export default async function CheckoutSuccessPage({ searchParams }: PageProps<"/[lang]/checkout/success">) {
  const { order: orderParam, key: keyParam } = await searchParams;
  const orderId = typeof orderParam === "string" && /^[a-z0-9]{10,40}$/.test(orderParam) ? orderParam : null;
  const key = typeof keyParam === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(keyParam) ? keyParam : null;
  if (!orderId) return <Problem title="We couldn’t find that order" />;
  const returnPath = `/checkout/success/?${new URLSearchParams(key ? { order: orderId, key } : { order: orderId })}`;

  const owner = await db.order.findUnique({ where: { id: orderId }, select: { userId: true } });
  if (!owner) return <Problem title="We couldn’t find that order" />;

  // Who may see the order: its account's owner once signed in, and the buyer coming back from Paysera,
  // whose return link carries a key only our server can make.
  const openLink = key !== null && checkoutService.isReturnKey(orderId, key);
  // A signed-out buyer who used the email of an existing account: the order was saved to that account,
  // so its eSIM is shown only after signing in (it's also emailed to that address).
  let savedToAccount = false;
  if (owner.userId) {
    if (!(await getOptionalSession()) && openLink) savedToAccount = true;
    else {
      const user = await requireAccountUser(returnPath);
      if (user.id !== owner.userId) return <Problem title="We couldn’t find that order" />;
    }
  } else if (!openLink) {
    return <Problem title="We couldn’t find that order" />;
  }

  // Asks Paysera directly, so this works even before (or without) its webhook.
  const result = await checkoutService.confirmPayment(orderId).catch((error: Error) => error);
  if (result instanceof Error) {
    console.error(result);
    return <Problem title="We couldn’t confirm your payment yet" retry />;
  }
  const guest = !owner.userId;

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      email: true,
      orderNumber: true,
      status: true,
      totalMinor: true,
      currency: true,
      createdAt: true,
      items: {
        select: {
          type: true,
          status: true,
          plan: { select: planSummarySelect },
          esim: { select: { id: true, lpaString: true } },
          targetEsimId: true,
        },
      },
    },
  });
  if (!order) return <Problem title="We couldn’t find that order" />;

  if (result.state === "unpaid") {
    return (
      <Problem
        title="Your payment hasn’t gone through"
        body="This order was cancelled and you haven’t been charged. You can go back and try again."
      />
    );
  }

  if (result.state === "pending") {
    const waitedTooLong = Date.now() - order.createdAt.getTime() > MAX_WAIT_MS;
    return (
      <main className={`container ${styles.page}`}>
        <div className={styles.card}>
          <span className={styles.spinner} aria-hidden="true" />
          <h1>Confirming your payment…</h1>
          <p className={styles.lead} role="status">
            We’re waiting for Paysera to confirm your payment. Card payments usually take a few seconds; bank
            payments can take longer. This page updates by itself.
          </p>
          {waitedTooLong ? (
            <p className={styles.lead}>
              Still waiting. You can close this page: as soon as the payment is confirmed, we’ll email your eSIM and
              invoice to <strong>{order.email}</strong>.
            </p>
          ) : (
            <AutoRefresh everyMs={4000} />
          )}
          <dl className={styles.meta}>
            <div>
              <dt>Order</dt>
              <dd>{order.orderNumber}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{formatMoney(order.totalMinor, order.currency)}</dd>
            </div>
          </dl>
        </div>
      </main>
    );
  }

  const item = order.items[0];
  const label = item ? planLabel(item.plan) : "eSIM";

  if (savedToAccount) {
    return (
      <main className={`container ${styles.page}`}>
        <div className={styles.card}>
          <span className={styles.badge} data-tone="ok">
            <Check width={28} height={28} />
          </span>
          <h1>Payment received!</h1>
          <p className={styles.lead}>
            Your <strong>{label}</strong> eSIM and your invoice are on their way to the email you entered. That email
            already has an Avealo account, so we’ve saved this order there too.
          </p>
          <p className={styles.lead}>Log in to see your QR code, install steps and usage in My eSIMs.</p>
          <div className={styles.actions}>
            <Link href={`/login/?next=${encodeURIComponent(returnPath)}`} className="btn btn--primary">
              Log in to see your eSIM <ArrowRight />
            </Link>
          </div>
          <dl className={styles.meta}>
            <div>
              <dt>Order</dt>
              <dd>{order.orderNumber}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>{formatMoney(order.totalMinor, order.currency)}</dd>
            </div>
          </dl>
        </div>
      </main>
    );
  }
  const esim = item?.esim;
  const topUp = item?.type === OrderItemType.TOP_UP;
  const failed = order.status === OrderStatus.FAILED || item?.status === FulfilmentStatus.FAILED;
  const waitedTooLong = Date.now() - order.createdAt.getTime() > MAX_WAIT_MS;

  return (
    <main className={`container ${styles.page}`}>
      <div className={styles.card}>
        {topUp && item.status === FulfilmentStatus.FULFILLED ? (
          <>
            <span className={styles.badge} data-tone="ok">
              <Check width={28} height={28} />
            </span>
            <h1>Your data is ready!</h1>
            <p className={styles.lead}>
              Payment received and <strong>{dataLabel(item.plan.dataMb)}</strong> added to your eSIM. There’s nothing to install.
            </p>
            <div className={styles.actions}>
              <Link href={`/account/esims/${item.targetEsimId}`} className="btn btn--primary">
                See your eSIM <ArrowRight />
              </Link>
            </div>
          </>
        ) : esim ? (
          <>
            <span className={styles.badge} data-tone="ok">
              <Check width={28} height={28} />
            </span>
            <h1>You’re all set!</h1>
            <p className={styles.lead}>
              Payment received and your <strong>{label}</strong> eSIM is ready. We’ve also emailed it to you
              {guest && <>, with your invoice, at <strong>{order.email}</strong></>}.
            </p>
            <InstallBlock lpa={esim.lpaString} />
            {guest && (
              <p className={styles.lead}>
                Keep that email: it’s how you’ll find your QR code again. Want your eSIMs in one place?{" "}
                <Link href="/sign-up/">Create a free account</Link> with the same email and they’ll appear in My eSIMs.
              </p>
            )}
            <div className={styles.actions}>
              {!guest && (
                <Link href={`/account/esims/${esim.id}`} className="btn btn--primary">
                  Open in My eSIMs <ArrowRight />
                </Link>
              )}
              <Link href={`${ROUTES.faq}?article=qr-wont-scan`} className="btn btn--soft">
                Installation help
              </Link>
            </div>
          </>
        ) : failed ? (
          <>
            <span className={styles.badge} data-tone="error">!</span>
            <h1>{topUp ? "We couldn’t add your data" : "We couldn’t issue your eSIM"}</h1>
            <p className={styles.lead}>
              Your payment went through, but we couldn’t complete the order. Our team has been alerted and will
              fix it or refund you in full. You don’t need to do anything.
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
            <h1>{topUp ? "Adding your data…" : "Preparing your eSIM…"}</h1>
            <p className={styles.lead} role="status">
              Payment received.{" "}
              {topUp ? "We’re adding the data to your eSIM" : <>We’re preparing your <strong>{label}</strong> eSIM</>}, which
              usually takes less than a minute and at busy times longer. This page updates by itself.
            </p>
            {waitedTooLong ? (
              <p className={styles.lead}>
                It’s taking longer than usual. We’ll email you the moment it’s ready
                {guest || topUp ? <> at <strong>{order.email}</strong>.</> : <>, and it will appear in <Link href="/account/esims">My eSIMs</Link>.</>}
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
            <dd>{order.email}</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}

/** QR code and manual code. The code is as good as the eSIM, so it never goes into a link. */
async function InstallBlock({ lpa }: { lpa: string }) {
  const qrSvg = await QRCode.toString(lpa, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0b1324", light: "#ffffff00" },
  });
  return (
    <div className={styles.install}>
      {/* Markup generated by the qrcode library from the LPA string. */}
      <div className={styles.qr} role="img" aria-label="eSIM QR code" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <div className={styles.installText}>
        <p>
          <strong>On another phone or a computer?</strong> Scan this QR code with the phone you’re travelling with.
        </p>
        <p>
          <strong>On your travel phone right now?</strong> Copy the code below and paste it under Settings › Add eSIM ›
          Enter details manually.
        </p>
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
  body = "If you were charged, your order is safe: we’ll email your eSIM as soon as it’s ready.",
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
          <Link href={`${ROUTES.contact}?topic=billing`} className="btn btn--primary">
            Contact support
          </Link>
        </div>
      </div>
    </main>
  );
}
