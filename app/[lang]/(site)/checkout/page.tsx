import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Calendar, Check, Mail, Signal, Smartphone, Wifi } from "@/components/ui/icons";
import { findEntry } from "@/lib/catalogue";
import { formatMoney } from "@/lib/format";
import { ROUTES, esimPath } from "@/lib/routes";
import { checkoutService } from "@/server/container";
import { ProviderError } from "@/server/modules/orders/megaesim.client";
import { getOptionalSession, requireAccountUser } from "@/server/modules/auth/auth.guard";
import { getCatalogue, getMegaEsimPlans } from "@/server/modules/catalogue/megaesim";
import styles from "@/styles/checkout/checkout.module.css";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: PageProps<"/[lang]/checkout">) {
  const { plan: planParam, from, cancelled } = await searchParams;
  const planId = typeof planParam === "string" ? planParam : "";
  const slug = typeof from === "string" ? from : "";
  const checkoutPath = `/checkout/?${new URLSearchParams({ plan: planId, from: slug })}`;
  // Signing in is optional: guests give an email when they pay. A signed-in account must still be verified.
  const user = (await getOptionalSession()) ? await requireAccountUser(checkoutPath) : null;

  const { entries } = await getCatalogue();
  const entry = findEntry(slug, entries);
  const listed = entry ? await getMegaEsimPlans(entry) : null;
  if (!entry || !listed?.some((option) => option.id === planId)) notFound();

  const quoted = await checkoutService.quote(planId).catch((error: Error) => error);
  const back = `${esimPath(entry.slug)}?plan=${encodeURIComponent(planId)}`;
  if (quoted instanceof Error) {
    // Logged in full for the server logs (Railway › Deployments › Logs); shown briefly on the page.
    console.error(`Checkout: couldn’t load plan ${planId} from MegaEsim:`, quoted);
    const providerCode = quoted instanceof ProviderError ? quoted.providerCode : null;
    return (
      <main className={`container ${styles.page}`}>
        <h1 className={styles.title}>This plan isn’t available right now</h1>
        <p className={styles.lead}>
          {providerCode === "plan_unavailable" || providerCode === "invalid_plan"
            ? "It has just sold out or changed."
            : "We couldn’t reach our network partner to confirm the price. Please try again in a moment."}{" "}
          <Link href={back}>Choose another plan</Link>.
        </p>
        <p className={styles.small}>
          Reason: {quoted.message}
          {providerCode ? ` (${providerCode})` : ""}
        </p>
      </main>
    );
  }
  const plan = quoted;

  const data = plan.is_unlimited || plan.data_gb === null ? "Unlimited data" : `${plan.data_gb} GB data`;
  const total = formatMoney(plan.priceMinor, "USD");
  const facts = [
    { icon: Signal, label: data },
    { icon: Calendar, label: `${plan.validity_days} days, from ${plan.plan_kind === "number" ? "installation" : "first connection"}` },
    plan.plan_kind === "number"
      ? { icon: Smartphone, label: "Includes a phone number, calls & texts" }
      : { icon: Smartphone, label: "Data only, keep your home number" },
    ...(plan.supports_hotspot ? [{ icon: Wifi, label: "Hotspot allowed" }] : []),
  ];

  return (
    <main className={`container ${styles.page}`}>
      <Breadcrumb
        items={[
          { label: "eSIM", href: ROUTES.destinations },
          { label: entry.name, href: esimPath(entry.slug) },
          { label: "Checkout", href: "/checkout/" },
        ]}
      />
      <h1 className={styles.title}>Checkout</h1>

      {cancelled === "1" && (
        <p className={styles.notice} role="status">
          Payment cancelled, you haven’t been charged. You can try again whenever you’re ready.
        </p>
      )}
      {checkoutService.paymentFreeTest ? (
        <p className={styles.notice} data-tone="test" role="note">
          <strong>Test mode, no payment.</strong> Orders go straight to the MegaEsim sandbox for free: you get a test
          eSIM with a real-looking QR code that won’t install on a phone. Nobody is charged.
        </p>
      ) : (
        checkoutService.testMode && (
          <p className={styles.notice} data-tone="test" role="note">
            <strong>Test mode.</strong> Orders go to the MegaEsim sandbox: you get a test eSIM that won’t install on a
            phone. With the Paysera project in Test Mode, pay with the test card 4111 1111 1111 1111 (expiry 03/30, CVC 737).
          </p>
        )
      )}

      <div className={styles.layout}>
        <div className={styles.steps}>
          <section className={styles.card} aria-labelledby="plan-title">
            <p className={styles.step}>1 · Your eSIM</p>
            <div className={styles.planHead}>
              <DestinationFlag entry={entry} size={48} />
              <div>
                <h2 id="plan-title">{entry.name} eSIM</h2>
                <p>{plan.name}</p>
              </div>
              <Link href={back} className={styles.change}>
                Change plan
              </Link>
            </div>
            <ul className={styles.facts}>
              {facts.map(({ icon: Icon, label }) => (
                <li key={label}>
                  <Icon width={18} height={18} />
                  {label}
                </li>
              ))}
            </ul>
            {plan.fup_note && <p className={styles.small}>{plan.fup_note}</p>}
          </section>

          <section className={styles.card} aria-labelledby="delivery-title">
            <p className={styles.step}>2 · Delivery</p>
            <h2 id="delivery-title" className={styles.cardTitle}>
              Your QR code arrives instantly
            </h2>
            {user ? (
              <ul className={styles.checks}>
                <li>
                  <Mail width={18} height={18} /> Emailed to <strong>{user.email}</strong>
                </li>
                <li>
                  <Check width={18} height={18} /> Saved in <Link href="/account/esims">My eSIMs</Link>, with install steps
                </li>
              </ul>
            ) : (
              <ul className={styles.checks}>
                <li>
                  <Mail width={18} height={18} /> Emailed to you with your invoice: no account needed
                </li>
                <li>
                  <Check width={18} height={18} /> Have an account?{" "}
                  <Link href={`/login/?next=${encodeURIComponent(checkoutPath)}`}>Log in</Link> to keep it in My eSIMs
                </li>
              </ul>
            )}
          </section>

          <section className={styles.card} aria-labelledby="before-title">
            <p className={styles.step}>3 · Before you pay</p>
            <h2 id="before-title" className={styles.cardTitle}>
              Make sure your phone is ready
            </h2>
            <ul className={styles.checks}>
              <li>
                <Check width={18} height={18} /> Your phone supports eSIM and is carrier-unlocked.{" "}
                <Link href={`${ROUTES.devices}?back=${encodeURIComponent(`/checkout/?plan=${planId}&from=${entry.slug}`)}`}>
                  Check my phone
                </Link>
              </li>
              <li>
                <Check width={18} height={18} />
                {plan.plan_kind === "number"
                  ? "Validity starts when you install the eSIM, so install it just before you travel."
                  : "Validity starts when the eSIM first connects in the destination, so you can install it before you go."}
              </li>
            </ul>
          </section>
        </div>

        <aside className={styles.summary} aria-labelledby="summary-title">
          <h2 id="summary-title">Order summary</h2>
          <dl className={styles.lines}>
            <div>
              <dt>
                {entry.name} · {plan.name}
              </dt>
              <dd>{total}</dd>
            </div>
            <div className={styles.total}>
              <dt>Total</dt>
              <dd>{total}</dd>
            </div>
          </dl>
          <CheckoutForm
            guest={!user}
            loginHref={`/login/?next=${encodeURIComponent(checkoutPath)}`}
            signUpHref={`/sign-up/?plan=${encodeURIComponent(entry.slug)}`}
            planId={planId}
            destination={entry.slug}
            total={total}
            available={checkoutService.available}
            testOrder={checkoutService.paymentFreeTest}
            cardPayments={await checkoutService.cardPaymentsAvailable(plan.priceMinor)}
            cardWindow={checkoutService.cardWindow}
            terms={plan.plan_kind === "number" ? plan.terms ?? [] : null}
          />
          <p className={styles.small}>
            Prices in US dollars. By ordering you agree to our <Link href={ROUTES.terms}>terms</Link> and{" "}
            <Link href={`${ROUTES.terms}#cancellations-and-refunds`}>refund policy</Link>.
          </p>
        </aside>
      </div>
    </main>
  );
}
