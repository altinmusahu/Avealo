import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import QRCode from "qrcode";
import { AutoRefresh } from "@/components/checkout/AutoRefresh";
import { CopyButton } from "@/components/ui/CopyButton";
import { ToastProvider } from "@/components/ui/Toast";
import { ArrowRight, Check } from "@/components/ui/icons";
import { db } from "@/lib/db";
import { FulfilmentStatus, OrderItemType, OrderStatus } from "@/lib/generated/prisma/enums";
import { rich } from "@/lib/i18n/format";
import { getMessages, getUnits } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import { checkoutService } from "@/server/container";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { getOptionalSession, requireAccountUser } from "@/server/modules/auth/auth.guard";
import { getPlanNames } from "@/server/modules/catalogue/localized";
import styles from "@/styles/checkout/success.module.css";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).order.metaTitle, robots: { index: false } };
}

const strong = { strong: (text: string) => <strong>{text}</strong> };

/** How long the page keeps checking for a slowly allocated eSIM before suggesting My eSIMs. */
const MAX_WAIT_MS = 10 * 60 * 1000;

export default async function CheckoutSuccessPage({ searchParams }: PageProps<"/[lang]/checkout/success">) {
  const [{ order: orderParam, key: keyParam }, { order: t }, u] = await Promise.all([searchParams, getMessages(), getUnits()]);
  const orderId = typeof orderParam === "string" && /^[a-z0-9]{10,40}$/.test(orderParam) ? orderParam : null;
  const key = typeof keyParam === "string" && /^[A-Za-z0-9_-]{20,100}$/.test(keyParam) ? keyParam : null;
  if (!orderId) return <Problem title={t.notFound} />;
  const returnPath = `/checkout/success/?${new URLSearchParams(key ? { order: orderId, key } : { order: orderId })}`;

  const owner = await db.order.findUnique({ where: { id: orderId }, select: { userId: true } });
  if (!owner) return <Problem title={t.notFound} />;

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
      if (user.id !== owner.userId) return <Problem title={t.notFound} />;
    }
  } else if (!openLink) {
    return <Problem title={t.notFound} />;
  }

  // Asks Paysera directly, so this works even before (or without) its webhook.
  const result = await checkoutService.confirmPayment(orderId).catch((error: Error) => error);
  if (result instanceof Error) {
    console.error(result);
    return <Problem title={t.notConfirmed} retry />;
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
  if (!order) return <Problem title={t.notFound} />;

  if (result.state === "unpaid") {
    return (
      <Problem
        title={t.unpaidTitle}
        body={t.unpaidBody}
      />
    );
  }

  if (result.state === "pending") {
    const waitedTooLong = Date.now() - order.createdAt.getTime() > MAX_WAIT_MS;
    return (
      <main className={`container ${styles.page}`}>
        <div className={styles.card}>
          <span className={styles.spinner} aria-hidden="true" />
          <h1>{t.pendingTitle}</h1>
          <p className={styles.lead} role="status">
            {t.pendingBody}
          </p>
          {waitedTooLong ? (
            <p className={styles.lead}>
              {rich(t.pendingSlow, strong, { email: order.email })}
            </p>
          ) : (
            <AutoRefresh everyMs={4000} />
          )}
          <dl className={styles.meta}>
            <div>
              <dt>{t.number}</dt>
              <dd>{order.orderNumber}</dd>
            </div>
            <div>
              <dt>{t.total}</dt>
              <dd>{u.money(order.totalMinor, order.currency)}</dd>
            </div>
          </dl>
        </div>
      </main>
    );
  }

  const item = order.items[0];
  const label = item ? (await getPlanNames()).label(item.plan) : "eSIM";

  if (savedToAccount) {
    return (
      <main className={`container ${styles.page}`}>
        <div className={styles.card}>
          <span className={styles.badge} data-tone="ok">
            <Check width={28} height={28} />
          </span>
          <h1>{t.savedTitle}</h1>
          <p className={styles.lead}>
            {rich(t.savedBody, strong, { plan: label })}
          </p>
          <p className={styles.lead}>{t.savedLogin}</p>
          <div className={styles.actions}>
            <Link href={`/login/?next=${encodeURIComponent(returnPath)}`} className="btn btn--primary">
              {t.savedCta} <ArrowRight />
            </Link>
          </div>
          <dl className={styles.meta}>
            <div>
              <dt>{t.number}</dt>
              <dd>{order.orderNumber}</dd>
            </div>
            <div>
              <dt>{t.paid}</dt>
              <dd>{u.money(order.totalMinor, order.currency)}</dd>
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
            <h1>{t.topUpTitle}</h1>
            <p className={styles.lead}>
              {rich(t.topUpBody, strong, { data: u.megabytes(item.plan.dataMb) })}
            </p>
            <div className={styles.actions}>
              <Link href={`/account/esims/${item.targetEsimId}`} className="btn btn--primary">
                {t.seeEsim} <ArrowRight />
              </Link>
            </div>
          </>
        ) : esim ? (
          <>
            <span className={styles.badge} data-tone="ok">
              <Check width={28} height={28} />
            </span>
            <h1>{t.readyTitle}</h1>
            <p className={styles.lead}>
              {rich(guest ? t.readyBodyGuest : t.readyBody, strong, { plan: label, email: order.email })}
            </p>
            <InstallBlock lpa={esim.lpaString} />
            {guest && (
              <p className={styles.lead}>
                {rich(t.guestKeep, { link: (text) => <Link href="/sign-up/">{text}</Link> })}
              </p>
            )}
            <div className={styles.actions}>
              {!guest && (
                <Link href={`/account/esims/${esim.id}`} className="btn btn--primary">
                  {t.openInEsims} <ArrowRight />
                </Link>
              )}
              <Link href={`${ROUTES.faq}?article=qr-wont-scan`} className="btn btn--soft">
                {t.installHelp}
              </Link>
            </div>
          </>
        ) : failed ? (
          <>
            <span className={styles.badge} data-tone="error">!</span>
            <h1>{topUp ? t.failedTopUp : t.failedEsim}</h1>
            <p className={styles.lead}>
              {t.failedBody}
            </p>
            <div className={styles.actions}>
              <Link href={`${ROUTES.contact}?topic=billing`} className="btn btn--primary">
                {t.contact}
              </Link>
            </div>
          </>
        ) : (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            <h1>{topUp ? t.addingTitle : t.preparingTitle}</h1>
            <p className={styles.lead} role="status">
              {topUp ? t.addingBody : rich(t.preparingBody, strong, { plan: label })}
            </p>
            {waitedTooLong ? (
              <p className={styles.lead}>
                {guest || topUp
                  ? rich(t.slowEmail, strong, { email: order.email })
                  : rich(t.slowAccount, { link: (text) => <Link href="/account/esims">{text}</Link> })}
              </p>
            ) : (
              <AutoRefresh everyMs={4000} />
            )}
          </>
        )}

        <dl className={styles.meta}>
          <div>
            <dt>{t.number}</dt>
            <dd>{order.orderNumber}</dd>
          </div>
          <div>
            <dt>{t.paid}</dt>
            <dd>{u.money(order.totalMinor, order.currency)}</dd>
          </div>
          <div>
            <dt>{t.email}</dt>
            <dd>{order.email}</dd>
          </div>
        </dl>
      </div>
    </main>
  );
}

/** QR code and manual code. The code is as good as the eSIM, so it never goes into a link. */
async function InstallBlock({ lpa }: { lpa: string }) {
  const { order: t } = await getMessages();
  const qrSvg = await QRCode.toString(lpa, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0b1324", light: "#ffffff00" },
  });
  return (
    <div className={styles.install}>
      {/* Markup generated by the qrcode library from the LPA string. */}
      <div className={styles.qr} role="img" aria-label={t.qrLabel} dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <div className={styles.installText}>
        <p>
          {rich(t.otherDevice, strong)}
        </p>
        <p>
          {rich(t.thisPhone, strong)}
        </p>
        {/* A div, not a <p>: the toast provider renders its own <div>, which a <p> can't contain. */}
        <div className={styles.code}>
          <span>{t.manualCode}</span>
          <code>{lpa}</code>
          <ToastProvider>
            <CopyButton value={lpa} label={t.manualCode} />
          </ToastProvider>
        </div>
      </div>
    </div>
  );
}

async function Problem({
  title,
  body,
  retry = false,
  children,
}: {
  title: string;
  body?: string;
  retry?: boolean;
  children?: React.ReactNode;
}) {
  const { order: t } = await getMessages();
  return (
    <main className={`container ${styles.page}`}>
      <div className={styles.card}>
        <span className={styles.badge} data-tone="error">!</span>
        <h1>{title}</h1>
        <p className={styles.lead}>{body ?? t.problemBody}</p>
        {retry && <AutoRefresh everyMs={5000} />}
        {children}
        <div className={styles.actions}>
          <Link href={`${ROUTES.contact}?topic=billing`} className="btn btn--primary">
            {t.contact}
          </Link>
        </div>
      </div>
    </main>
  );
}
