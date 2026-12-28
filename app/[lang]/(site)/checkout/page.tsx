import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import { ChargedInDollars, Price } from "@/components/currency/Currency";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Antenna, Calendar, Check, Mail, Signal, Smartphone } from "@/components/ui/icons";
import { planNetworks, planSizeLabel, usdMinor } from "@/lib/catalogue";
import { validityLabel } from "@/lib/format";
import { formatPrice } from "@/lib/currency";
import { ROUTES, esimPath } from "@/lib/routes";
import { checkoutService } from "@/server/container";
import { getOptionalSession, requireAccountUser } from "@/server/modules/auth/auth.guard";
import { findPlan } from "@/server/modules/catalogue/catalogue";
import styles from "@/styles/checkout/checkout.module.css";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: PageProps<"/[lang]/checkout">) {
  const { plan: planParam, from, cancelled } = await searchParams;
  const planId = typeof planParam === "string" ? planParam : "";
  const slug = typeof from === "string" ? from : "";
  const checkoutPath = `/checkout/?${new URLSearchParams({ plan: planId, from: slug })}`;
  // Signing in is optional: guests give an email when they pay. A signed-in account must still be verified.
  const user = (await getOptionalSession()) ? await requireAccountUser(checkoutPath) : null;

  const found = await findPlan(slug, planId);
  if (!found) notFound();
  const { entry, plan } = found;
  const back = `${esimPath(entry.slug)}?plan=${encodeURIComponent(planId)}`;

  const withNumber = plan.details?.kind === "number";
  const name = plan.details?.name ?? "";
  const priceMinor = usdMinor(plan.price);
  // The pay button names the amount Paysera will really charge.
  const total = formatPrice(priceMinor, "USD");
  const [available, cardPayments] = await Promise.all([
    checkoutService.available(),
    checkoutService.cardPaymentsAvailable(priceMinor),
  ]);
  const networks = planNetworks(plan);
  const facts = [
    { icon: Signal, label: planSizeLabel(plan.dataGb) },
    { icon: Calendar, label: plan.validityDays === null ? "Never expires" : `${validityLabel(plan.validityDays)}, once activated` },
    withNumber
      ? { icon: Smartphone, label: "Includes a phone number, calls & texts" }
      : { icon: Smartphone, label: "Data only, keep your home number" },
    ...(networks.length > 12
      ? [{ icon: Antenna, label: `Works on ${networks.length} networks in ${entry.countryCount} countries` }]
      : networks.length > 0
        ? [{ icon: Antenna, label: `Works on ${networks.join(", ")}` }]
        : []),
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
      <div className={styles.layout}>
        <div className={styles.steps}>
          <section className={styles.card} aria-labelledby="plan-title">
            <p className={styles.step}>1 · Your eSIM</p>
            <div className={styles.planHead}>
              <DestinationFlag entry={entry} size={48} />
              <div>
                <h2 id="plan-title">{entry.name} eSIM</h2>
                <p>{name}</p>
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
          </section>

          <section className={styles.card} aria-labelledby="delivery-title">
            <p className={styles.step}>2 · Delivery</p>
            <h2 id="delivery-title" className={styles.cardTitle}>
              Your QR code arrives in minutes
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
                {plan.validityDays === null
                  ? "This plan has no end date, so you can install it whenever you like."
                  : "You can install the eSIM before you go. Turn on its data only once you arrive."}
              </li>
            </ul>
          </section>
        </div>

        <aside className={styles.summary} aria-labelledby="summary-title">
          <h2 id="summary-title">Order summary</h2>
          <dl className={styles.lines}>
            <div>
              <dt>
                {entry.name} · {name}
              </dt>
              <dd><Price usdMinor={priceMinor} /></dd>
            </div>
            <div className={styles.total}>
              <dt>Total</dt>
              <dd><Price usdMinor={priceMinor} /></dd>
            </div>
          </dl>
          <ChargedInDollars usdMinor={priceMinor} className={styles.charged} />
          <CheckoutForm
            guest={!user}
            loginHref={`/login/?next=${encodeURIComponent(checkoutPath)}`}
            signUpHref={`/sign-up/?plan=${encodeURIComponent(entry.slug)}`}
            planId={planId}
            destination={entry.slug}
            total={total}
            available={available}
            cardPayments={cardPayments}
            cardWindow={checkoutService.cardWindow}
            priceMinor={priceMinor}
          />
          <p className={styles.small}>
            Payment is taken in US dollars. By ordering you agree to our <Link href={ROUTES.terms}>terms</Link> and{" "}
            <Link href={`${ROUTES.terms}#cancellations-and-refunds`}>refund policy</Link>.
          </p>
        </aside>
      </div>
    </main>
  );
}
