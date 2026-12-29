import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import { ChargedInDollars, Price } from "@/components/currency/Currency";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { PageMessages } from "@/components/i18n/PageMessages";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Antenna, Calendar, Check, Mail, Signal, Smartphone } from "@/components/ui/icons";
import { planNetworks, usdMinor } from "@/lib/catalogue";
import { formatPrice } from "@/lib/currency";
import { LOCALE_META } from "@/lib/i18n/config";
import { format, rich } from "@/lib/i18n/format";
import { getLocale, getMessages, getUnits } from "@/lib/i18n/server";
import { ROUTES, esimPath } from "@/lib/routes";
import { checkoutService } from "@/server/container";
import { getOptionalSession, requireAccountUser } from "@/server/modules/auth/auth.guard";
import { findPlan } from "@/server/modules/catalogue/catalogue";
import { pageEntry } from "@/server/modules/catalogue/localized";
import styles from "@/styles/checkout/checkout.module.css";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).checkout.title, robots: { index: false } };
}

export default async function CheckoutPage({ searchParams }: PageProps<"/[lang]/checkout">) {
  const { plan: planParam, from, cancelled } = await searchParams;
  const planId = typeof planParam === "string" ? planParam : "";
  const slug = typeof from === "string" ? from : "";
  const checkoutPath = `/checkout/?${new URLSearchParams({ plan: planId, from: slug })}`;
  // Signing in is optional: guests give an email when they pay. A signed-in account must still be verified.
  const user = (await getOptionalSession()) ? await requireAccountUser(checkoutPath) : null;

  const found = await findPlan(slug, planId);
  if (!found) notFound();
  const { plan } = found;
  const [entry, locale, { checkout: t, destination }, u] = await Promise.all([
    pageEntry(found.entry),
    getLocale(),
    getMessages(),
    getUnits(),
  ]);
  const back = `${esimPath(entry.slug)}?plan=${encodeURIComponent(planId)}`;

  const withNumber = plan.details?.kind === "number";
  const name = u.plan(plan);
  const priceMinor = usdMinor(plan.price);
  // The pay button names the amount Paysera will really charge.
  const total = formatPrice(priceMinor, "USD", LOCALE_META[locale].intl);
  const [available, cardPayments] = await Promise.all([
    checkoutService.available(),
    checkoutService.cardPaymentsAvailable(priceMinor),
  ]);
  const networks = planNetworks(plan);
  const facts = [
    { icon: Signal, label: u.size(plan.dataGb) },
    { icon: Calendar, label: plan.validityDays === null ? t.neverExpires : format(t.onceActivated, { days: u.days(plan.validityDays) }) },
    withNumber
      ? { icon: Smartphone, label: t.withNumber }
      : { icon: Smartphone, label: t.dataOnly },
    ...(networks.length > 12
      ? [{ icon: Antenna, label: format(t.networksMany, { count: networks.length, countries: u.countries(Number(entry.countryCount)) }) }]
      : networks.length > 0
        ? [{ icon: Antenna, label: format(t.networks, { networks: networks.join(", ") }) }]
        : []),
  ];

  return (
    <main className={`container ${styles.page}`}>
      <Breadcrumb
        items={[
          { label: "eSIM", href: ROUTES.destinations },
          { label: entry.name, href: esimPath(entry.slug) },
          { label: t.title, href: "/checkout/" },
        ]}
      />
      <h1 className={styles.title}>{t.title}</h1>

      {cancelled === "1" && (
        <p className={styles.notice} role="status">
          {t.cancelled}
        </p>
      )}
      <div className={styles.layout}>
        <div className={styles.steps}>
          <section className={styles.card} aria-labelledby="plan-title">
            <p className={styles.step}>{t.stepPlan}</p>
            <div className={styles.planHead}>
              <DestinationFlag entry={entry} size={48} />
              <div>
                <h2 id="plan-title">{format(destination.heading, { name: entry.name })}</h2>
                <p>{name}</p>
              </div>
              <Link href={back} className={styles.change}>
                {t.change}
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
            <p className={styles.step}>{t.stepDelivery}</p>
            <h2 id="delivery-title" className={styles.cardTitle}>
              {t.deliveryTitle}
            </h2>
            {user ? (
              <ul className={styles.checks}>
                <li>
                  <Mail width={18} height={18} />
                  <span>{rich(t.emailedTo, { strong: (text) => <strong>{text}</strong> }, { email: user.email })}</span>
                </li>
                <li>
                  <Check width={18} height={18} />
                  <span>{rich(t.savedIn, { link: (text) => <Link href="/account/esims">{text}</Link> })}</span>
                </li>
              </ul>
            ) : (
              <ul className={styles.checks}>
                <li>
                  <Mail width={18} height={18} /> {t.guestEmail}
                </li>
                <li>
                  <Check width={18} height={18} />
                  <span>
                    {rich(t.guestLogin, {
                      link: (text) => <Link href={`/login/?next=${encodeURIComponent(checkoutPath)}`}>{text}</Link>,
                    })}
                  </span>
                </li>
              </ul>
            )}
          </section>

          <section className={styles.card} aria-labelledby="before-title">
            <p className={styles.step}>{t.stepReady}</p>
            <h2 id="before-title" className={styles.cardTitle}>
              {t.readyTitle}
            </h2>
            <ul className={styles.checks}>
              <li>
                <Check width={18} height={18} />
                <span>
                  {rich(t.supports, {
                    link: (text) => (
                      <Link href={`${ROUTES.devices}?back=${encodeURIComponent(`/checkout/?plan=${planId}&from=${entry.slug}`)}`}>
                        {text}
                      </Link>
                    ),
                  })}
                </span>
              </li>
              <li>
                <Check width={18} height={18} />
                {plan.validityDays === null ? t.noEndDate : t.installBefore}
              </li>
            </ul>
          </section>
        </div>

        <aside className={styles.summary} aria-labelledby="summary-title">
          <h2 id="summary-title">{t.summary}</h2>
          <dl className={styles.lines}>
            <div>
              <dt>
                {entry.name} · {name}
              </dt>
              <dd><Price usdMinor={priceMinor} /></dd>
            </div>
            <div className={styles.total}>
              <dt>{t.total}</dt>
              <dd><Price usdMinor={priceMinor} /></dd>
            </div>
          </dl>
          <ChargedInDollars usdMinor={priceMinor} className={styles.charged} />
          <PageMessages namespaces={["payment"]}>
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
          </PageMessages>
          <p className={styles.small}>
            {rich(t.agree, {
              terms: (text) => <Link href={ROUTES.terms}>{text}</Link>,
              refund: (text) => <Link href={`${ROUTES.terms}#cancellations-and-refunds`}>{text}</Link>,
            })}
          </p>
        </aside>
      </div>
    </main>
  );
}
