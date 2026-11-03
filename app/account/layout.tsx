import { AccountNav } from "@/components/account/AccountNav";
import { ToastProvider } from "@/components/account/Toast";
import { initials } from "@/lib/format";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";

/**
 * Shell for every /account page. Access control is NOT done here — layouts
 * render in parallel with pages, so each page calls `requireAccountUser()`.
 */
export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  const session = await getCurrentSession();
  if (!session) return children;

  const { name, email } = session.user;
  return (
    <ToastProvider>
      <AccountNav name={name} email={email} initials={initials(name, email)} />
      {children}
    </ToastProvider>
  );
}
