import { CurrencyProvider } from "@/components/currency/Currency";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SupportWidget } from "@/components/support/SupportWidget";
import { RevealObserver } from "@/components/ui/RevealObserver";
import { initials } from "@/lib/format";
import { whatsappNumber } from "@/lib/support";
import { getOptionalSession } from "@/server/modules/auth/auth.guard";
import { getCurrencySettings } from "@/server/modules/currency/rates";

/** Public pages: landing, plans, help, contact, devices, legal. */
export default async function SiteLayout({ children }: LayoutProps<"/[lang]">) {
  // Reading the session cookie makes these pages render per request.
  const session = await getOptionalSession();
  const account = session && {
    initials: initials(session.user.name, session.user.email),
    image: session.user.image,
  };

  const currency = await getCurrencySettings(session?.user.preferredCurrency);

  return (
    <CurrencyProvider {...currency}>
      <SiteHeader account={account} />
      <main>{children}</main>
      <SiteFooter />
      <RevealObserver />
      <SupportWidget whatsapp={whatsappNumber()} signedIn={session !== null} />
    </CurrencyProvider>
  );
}
