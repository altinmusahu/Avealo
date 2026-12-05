import { Link } from "@/lib/i18n/navigation";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { ListIcon, Lock, Shield } from "@/components/ui/icons";
import { ROUTES } from "@/lib/routes";
import { webPageSchema } from "@/lib/schema";
import { pageMetadata, pageSeo } from "@/lib/seo";

export const generateMetadata = () => pageMetadata("privacy");

/** Values in [BRACKETS] are placeholders from the design — fill them in before launch. */
const COLLECTED: [string, string][] = [
  [
    "Account",
    "Email address, name, profile picture (if you sign in with Google or Apple), language and preferred currency, email verification status.",
  ],
  [
    "Sign-in & security",
    "Hashed password (if you use one), sign-in provider IDs and tokens from Google or Apple, active sessions with IP address and device/browser type, one-time verification codes.",
  ],
  [
    "Orders & payments",
    "Order number, plans bought, prices, currency, coupon used, payment status and refunds. Card details are entered directly with our payment provider, Stripe; we never see or store your full card number.",
  ],
  [
    "eSIM & usage",
    "eSIM identifier (ICCID), activation code, status, data used and remaining, expiry date and the network partner providing service.",
  ],
  [
    "App & notifications",
    "Push notification tokens and device platform (iOS or Android), so we can send low-data and expiry alerts.",
  ],
  ["Support", "Messages you send us, your order number and any details you choose to share."],
];

const SECTIONS: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who we are",
    body: (
      <>
        <p>
          Avealo is operated by <strong>Avealo</strong>, [REGISTERED ADDRESS] (“Avealo”, “we”, “us”). We
          are the controller of the personal data described in this policy. You can reach us at{" "}
          <strong>info@avealo.com</strong>.
        </p>
        <p>
          This policy explains how we handle personal data under the EU General Data Protection Regulation (GDPR), the
          Swiss Federal Act on Data Protection (FADP) and other laws that apply where you use Avealo.
        </p>
      </>
    ),
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: (
      <>
        <table>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Examples</th>
            </tr>
          </thead>
          <tbody>
            {COLLECTED.map(([category, examples]) => (
              <tr key={category}>
                <td>{category}</td>
                <td>{examples}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          We do not collect the content of your browsing, your calls or your messages. Your mobile data travels through
          our network partners, not through Avealo.
        </p>
      </>
    ),
  },
  {
    id: "how-we-use-it",
    title: "How we use it",
    body: (
      <ul>
        <li>To create and secure your account and keep you signed in.</li>
        <li>To sell, deliver, install and top up your eSIMs, and to show your data usage.</li>
        <li>To take payments, issue receipts, process refunds and prevent fraud.</li>
        <li>To send service messages: order confirmations, your QR code, low-data and expiry alerts.</li>
        <li>To answer your support requests.</li>
        <li>With your consent only: product news and offers. You can unsubscribe at any time.</li>
      </ul>
    ),
  },
  {
    id: "legal-bases",
    title: "Legal bases",
    body: (
      <p>
        We process your data because it is <strong>necessary to perform our contract</strong> with you (account,
        orders, eSIM delivery), to meet <strong>legal obligations</strong> (accounting and tax records), for our{" "}
        <strong>legitimate interests</strong> (security, fraud prevention, improving the service), and on the basis of
        your <strong>consent</strong> (marketing emails, optional analytics), which you can withdraw at any time.
      </p>
    ),
  },
  {
    id: "who-we-share-it-with",
    title: "Who we share it with",
    body: (
      <>
        <p>We share only what each partner needs to do their job:</p>
        <ul>
          <li>
            <strong>Stripe</strong> — payment processing and fraud checks.
          </li>
          <li>
            <strong>[ESIM PROVIDER]</strong> — issuing your eSIM and providing network service and usage data.
          </li>
          <li>
            <strong>Google / Apple</strong> — only if you choose to sign in with them.
          </li>
          <li>
            <strong>[HOSTING PROVIDER]</strong>, <strong>[EMAIL PROVIDER]</strong>, <strong>[PUSH SERVICE]</strong> —
            hosting, transactional email and app notifications.
          </li>
          <li>Authorities, where we are legally required to.</li>
        </ul>
        <p>We do not sell your personal data, and we do not share it for third-party advertising.</p>
      </>
    ),
  },
  {
    id: "international-transfers",
    title: "International transfers",
    body: (
      <p>
        Some partners process data outside Switzerland and the EEA. Where they do, we rely on adequacy decisions or the
        European Commission’s Standard Contractual Clauses (and the Swiss equivalents), plus additional safeguards where
        needed.
      </p>
    ),
  },
  {
    id: "how-long-we-keep-it",
    title: "How long we keep it",
    body: (
      <ul>
        <li>
          <strong>Account data</strong> — while your account is open, then deleted within [X DAYS] of closing it.
        </li>
        <li>
          <strong>Orders, payments and invoices</strong> — as long as accounting and tax law requires (for example, 10
          years under Swiss law).
        </li>
        <li>
          <strong>eSIM usage data</strong> — [X MONTHS] after the eSIM expires.
        </li>
        <li>
          <strong>Sessions and verification codes</strong> — until they expire or you sign out.
        </li>
        <li>
          <strong>Support messages</strong> — [X MONTHS] after your request is closed.
        </li>
      </ul>
    ),
  },
  {
    id: "your-rights",
    title: "Your rights",
    body: (
      <>
        <p>
          You can ask to <strong>access</strong>, <strong>correct</strong>, <strong>delete</strong> or{" "}
          <strong>export</strong> your data, to <strong>restrict</strong> or <strong>object</strong> to certain
          processing, and to <strong>withdraw consent</strong>. Many of these you can do yourself in{" "}
          <Link href={`${ROUTES.account}settings/`}>Account settings</Link>. For the rest, write to info@avealo.com; we
          reply within 30 days.
        </p>
        <p>
          You can also complain to a data protection authority, such as the Swiss FDPIC or the authority in your EU
          country.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <p>
        We use strictly necessary cookies to keep you signed in and secure checkout. With your consent, we may use
        [ANALYTICS TOOL] to understand how the site is used. You can change your choice anytime in [COOKIE SETTINGS].
      </p>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        We encrypt data in transit, hash passwords, limit staff access to what they need, and keep sign-in sessions you
        can review and end at any time from your account.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        Avealo is not intended for children under [16]. We do not knowingly collect their data; if you believe we have,
        contact us and we will delete it.
      </p>
    ),
  },
  {
    id: "changes-and-contact",
    title: "Changes & contact",
    body: (
      <>
        <p>
          We may update this policy. If the changes are significant, we’ll tell you by email or in the app before they
          apply.
        </p>
        <p>
          Questions? <strong>info@avealo.com</strong> · Avealo, [REGISTERED ADDRESS]. EU representative (if
          required): [EU REPRESENTATIVE].
        </p>
      </>
    ),
  },
];

export default async function PrivacyPolicyPage() {
  return (
    <>
      <JsonLd
        data={webPageSchema({
          type: "WebPage",
          name: "Privacy policy",
          description: (await pageSeo("privacy")).description,
          path: ROUTES.privacy,
        })}
      />
      <LegalPage
        title="Privacy"
        accent="policy"
        meta="Last updated: [DATE] · Applies to avealo.[DOMAIN], the Avealo apps and our support channels."
        highlights={[
          {
            icon: <ListIcon />,
            title: "We collect only what we need",
            body: "Your account, your orders, and the technical data needed to deliver and run your eSIM.",
          },
          {
            icon: <Lock />,
            title: "We never sell your data",
            body: "We share it only with the partners who help us deliver the service, like payments and networks.",
          },
          {
            icon: <Shield />,
            title: "You stay in control",
            body: "Access, correct, export or delete your data at any time from your account or by writing to us.",
          },
        ]}
        sections={SECTIONS}
      />
    </>
  );
}
