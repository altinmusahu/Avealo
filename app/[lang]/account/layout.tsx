import { CurrencyProvider } from "@/components/currency/Currency";
import { PageMessages } from "@/components/i18n/PageMessages";
import { AccountNav } from "@/components/layout/AccountNav";
import { SupportWidget } from "@/components/support/SupportWidget";
import { ToastProvider } from "@/components/ui/Toast";
import { initials } from "@/lib/format";
import { whatsappNumber } from "@/lib/support";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import { getCurrencySettings } from "@/server/modules/currency/rates";

/**
 * Shell for every /account page. Access control is NOT done here — layouts
 * render in parallel with pages, so each page calls `requireAccountUser()`.
 */
export default async function AccountLayout({ children }: LayoutProps<"/[lang]/account">) {
  const session = await getCurrentSession();
  if (!session) return children;

  const { name, email, image, preferredCurrency } = session.user;
  const currency = await getCurrencySettings(preferredCurrency);
  return (
    <ToastProvider>
      <PageMessages namespaces={["accountNav"]}>
        <AccountNav name={name} email={email} initials={initials(name, email)} image={image} />
      </PageMessages>
      <CurrencyProvider {...currency}>{children}</CurrencyProvider>
      <SupportWidget whatsapp={whatsappNumber()} signedIn />
    </ToastProvider>
  );
}
