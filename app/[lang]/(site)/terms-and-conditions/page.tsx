import { Link } from "@/lib/i18n/navigation";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { pageMetadata, pageSeo } from "@/lib/seo";
import styles from "@/styles/legal/legal-page.module.css";

export const generateMetadata = () => pageMetadata("terms");

/** Values in [BRACKETS] are placeholders from the design — fill them in before launch. */
const SECTIONS: LegalSection[] = [
  {
    id: "about-these-terms",
    title: "About these terms",
    body: (
      <p>
        These terms are a contract between you and <strong>Avealo</strong>, Eduard Lir 100, Kati 2, Nr. 3, 10000 Prishtine, Kosovo (“Avealo”,
        “we”). They apply when you use our website or apps and when you buy an eSIM or top-up. By placing an order you
        accept them. How we handle personal data is explained in our <Link href={ROUTES.privacy}>Privacy policy</Link>.
      </p>
    ),
  },
  {
    id: "your-account",
    title: "Your account",
    body: (
      <p>
        You can buy as a guest with an email address, or create an account with email and password, Google or Apple.
        Keep your sign-in details safe; you’re responsible for activity on your account. You must be at least [16] years
        old, or have permission from a parent or guardian.
      </p>
    ),
  },
  {
    id: "compatible-devices",
    title: "Compatible devices",
    body: (
      <p>
        Avealo eSIMs only work on devices that support eSIM and are <strong>not locked to a carrier</strong>. Please
        check our <Link href={ROUTES.devices}>compatible devices</Link> page before buying. We cannot refund an eSIM
        because a device turned out to be incompatible or locked, unless it was never installed (see section 08).
      </p>
    ),
  },
  {
    id: "buying-a-plan",
    title: "Buying a plan",
    body: (
      <ul>
        <li>
          Each plan shows its data amount (or “unlimited”, where offered), validity period, coverage countries and price
          before you pay.
        </li>
        <li>Prices are set and charged in US dollars and include VAT where applicable. You can view them in EUR, USD or CHF; EUR and CHF amounts are converted at the current exchange rate, and the exact US dollar amount is shown before you pay.</li>
        <li>
          Coupons can be used once per order, can’t be exchanged for cash, and may have an expiry date or a limited
          number of uses.
        </li>
        <li>Payment is processed by Paysera. Your order is confirmed when payment succeeds.</li>
      </ul>
    ),
  },
  {
    id: "delivery-and-activation",
    title: "Delivery & activation",
    body: (
      <>
        <p>
          After payment we send your eSIM QR code and manual activation code by email and show them in your account. This
          usually takes seconds but can take longer while our network partner prepares your eSIM.
        </p>
        <p className={styles.note}>
          <strong>Important:</strong> most eSIMs can only be installed once. If you delete an installed eSIM from your
          phone, it usually cannot be reinstalled.
        </p>
        <p>
          Your plan’s validity starts when the eSIM <strong>first connects to a supported network</strong> at your
          destination, unless a plan says otherwise. The plan ends when its validity period runs out or its data is used
          up, whichever comes first. Unused data does not carry over.
        </p>
      </>
    ),
  },
  {
    id: "coverage-and-data",
    title: "Coverage & data",
    body: (
      <p>
        Service is provided by our network partner(s) in each country. Speed and coverage depend on the local network,
        your location, your device and network congestion, so we can’t guarantee a particular speed or uninterrupted
        service. Plans are data-only: they don’t include a phone number, calls or SMS, unless the plan says so. Hotspot
        use is allowed where the local network permits it.
      </p>
    ),
  },
  {
    id: "top-ups",
    title: "Top-ups",
    body: (
      <p>
        You can add data to an active eSIM from your account or the app, where a top-up is available for that plan.
        Top-ups follow the same terms as the plan they extend, and their validity is shown before you pay.
      </p>
    ),
  },
  {
    id: "cancellations-and-refunds",
    title: "Cancellations & refunds",
    body: (
      <>
        <ul>
          <li>
            <strong>Not installed:</strong> you can cancel and get a full refund within 5 days of purchase, as long as
            the eSIM has not been installed or activated.
          </li>
          <li>
            <strong>Installed or activated:</strong> because the service has started, it can’t be refunded, except where
            it doesn’t work because of a fault on our side or our partner’s and we can’t fix it.
          </li>
          <li>
            <strong>Faults:</strong> contact us within 5 days, with your order number. If we confirm a fault, we’ll offer
            a replacement or a refund to your original payment method.
          </li>
        </ul>
        <p className={styles.note}>
          If you are a consumer in the EU or Switzerland: by asking us to deliver your eSIM immediately after purchase,
          you agree that the service begins straight away. Your statutory right of withdrawal ends once the eSIM is
          installed or activated. The refund options above apply in addition to your legal rights.
        </p>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <p>
        Don’t use Avealo for anything illegal, to send spam, to resell eSIMs without our written agreement, or in devices
        like routers or IoT equipment unless a plan allows it. We may suspend service if we reasonably believe these
        rules are broken.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Liability",
    body: (
      <p>
        We’re responsible for providing the service with reasonable care. To the extent the law allows, we aren’t liable
        for indirect losses, such as missed bookings or lost business, or for problems caused by your device, its
        settings or local networks outside our control. Our total liability for any order is limited to the amount you
        paid for it. Nothing in these terms limits liability that can’t be limited by law.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes",
    body: (
      <p>
        We may update these terms, for example when we add features or when the law changes. The version in force when
        you bought a plan applies to that plan. We’ll tell you about important changes by email or in the app.
      </p>
    ),
  },
  {
    id: "law-and-contact",
    title: "Law & contact",
    body: (
      <>
        <p>
          These terms are governed by <strong>the laws of the Republic of Kosovo</strong>. The courts of <strong>the competent courts of the Republic of Kosovo</strong>{" "}
          have jurisdiction, without affecting any mandatory consumer protections in your country of residence.
        </p>
        <p>
          Questions or complaints? <Link href={ROUTES.contact}>Contact us</Link> or write to{" "}
          <strong>info@avealo.com</strong> · Avealo, Eduard Lir 100, Kati 2, Nr. 3, 10000 Prishtine, Kosovo · NUI (business no.) 812514603.
        </p>
      </>
    ),
  },
];

export default async function TermsPage() {
  return (
    <>
      <JsonLd
        data={webPageSchema({
          type: "WebPage",
          name: "Terms & conditions",
          description: (await pageSeo("terms")).description,
          path: ROUTES.terms,
        })}
      />
      <LegalPage
        title="Terms &"
        accent="conditions"
        meta="Last updated: 08/12/2026 · Please read these terms before buying an eSIM."
        highlights={[
          { step: 1, title: "Check your phone first", body: "It must support eSIM and be carrier-unlocked." },
          {
            step: 2,
            title: "Validity starts on arrival",
            body: "The countdown begins when your eSIM first connects at your destination.",
          },
          {
            step: 3,
            title: "Unused means refundable",
            body: "eSIMs that were never installed can be refunded within 5 days.",
          },
        ]}
        sections={SECTIONS}
      />
    </>
  );
}
