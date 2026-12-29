"use client";

import { useLocale, useMessages, useNamespace } from "@/lib/i18n/client";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { localizePath } from "@/lib/i18n/paths";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ROUTES, stripSlash } from "@/lib/routes";
import styles from "@/styles/layout/account-nav.module.css";

const TABS = [
  { href: ROUTES.destinations, label: "destinations" },
  { href: "/account/esims", label: "esims" },
  { href: "/account/settings", label: "settings" },
] as const;

type Props = {
  name: string | null;
  email: string;
  initials: string;
  image: string | null;
};

export function AccountNav({ name, email, initials, image }: Props) {
  const t = useNamespace("accountNav");
  const { ui } = useMessages();
  const pathname = usePathname();
  const isActive = (href: string) => stripSlash(pathname).startsWith(stripSlash(href));

  return (
    <header className={styles.wrap}>
      <nav className={styles.bar} aria-label={t.label}>
        <Logo href={localizePath("/", useLocale())} label={ui.logoHome} className={styles.logo} />

        <ul className={styles.tabs}>
          {TABS.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={styles.tab}
                aria-current={isActive(tab.href) ? "page" : undefined}
              >
                {t[tab.label]}
              </Link>
            </li>
          ))}
        </ul>

        <div className={styles.actions}>
          <Link href="/#plans" className={`btn btn--primary btn--sm ${styles.buy}`}>
            {t.buy}
          </Link>
          <AvatarMenu name={name} email={email} initials={initials} image={image} />
        </div>
      </nav>
    </header>
  );
}

function AvatarMenu({ name, email, initials, image }: Props) {
  const t = useNamespace("accountNav");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={styles.menuRoot} ref={root}>
      <button
        type="button"
        className={styles.avatar}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.menu}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.avatarImage}><ProfileAvatar image={image} initials={initials} size={40} /></span>
      </button>

      {open && (
        <div className={styles.menu} role="menu">
          <div className={styles.menuWho}>
            {name && <strong>{name}</strong>}
            <span>{email}</span>
          </div>
          <Link href="/account/settings" className={styles.menuItem} role="menuitem" onClick={() => setOpen(false)}>
            {t.accountSettings}
          </Link>
          <SignOutButton className={styles.menuItem}>{t.signOut}</SignOutButton>
        </div>
      )}
    </div>
  );
}
