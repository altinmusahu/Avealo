"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { Bell, ChevronDown, Plus } from "@/components/ui/icons";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { ROUTES, stripSlash } from "@/lib/routes";
import styles from "@/styles/layout/account-nav.module.css";

const TABS = [
  { href: ROUTES.destinations, label: "Destinations" },
  { href: "/account/esims", label: "My eSIMs" },
  { href: "/account/settings", label: "Settings" },
];

type Props = {
  name: string | null;
  email: string;
  initials: string;
  image: string | null;
};

export function AccountNav({ name, email, initials, image }: Props) {
  const pathname = usePathname();
  const isActive = (href: string) => stripSlash(pathname).startsWith(stripSlash(href));
  const settings = stripSlash(pathname) === "/account/settings";
  const tabs = settings ? [
    { href: ROUTES.accountHome, label: "Overview" },
    { href: "/account/esims/#esim-list-title", label: "My eSIMs" },
    { href: "/account/esims/#recent-orders-title", label: "Orders" },
    { href: "/account/settings/", label: "Settings" },
  ] : TABS;

  return (
    <header className={`${styles.wrap} ${settings ? styles.settingsHeader : ""}`}>
      <nav className={styles.bar} aria-label="Account">
        <Logo href="/" className={styles.logo} />

        <ul className={styles.tabs}>
          {tabs.map((tab) => (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={styles.tab}
                aria-current={isActive(tab.href) ? "page" : undefined}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className={styles.actions}>
          <Link href={settings ? ROUTES.destinations : "/#plans"} className={`btn btn--primary btn--sm ${styles.buy}`}>
            {settings && <Plus width={19} height={19} />}
            Buy an eSIM
          </Link>
          {settings && (
            <Link href="/account/settings/?section=notifications" scroll={false} className={styles.bell} aria-label="Notifications">
              <Bell width={24} height={24} />
            </Link>
          )}
          <AvatarMenu name={name} email={email} initials={initials} image={image} chevron={settings} />
        </div>
      </nav>
    </header>
  );
}

function AvatarMenu({ name, email, initials, image, chevron }: Props & { chevron: boolean }) {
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
        aria-label="Account menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.avatarImage}><ProfileAvatar image={image} initials={initials} size={chevron ? 52 : 40} /></span>
        {chevron && <ChevronDown width={18} height={18} />}
      </button>

      {open && (
        <div className={styles.menu} role="menu">
          <div className={styles.menuWho}>
            {name && <strong>{name}</strong>}
            <span>{email}</span>
          </div>
          <Link href="/account/settings" className={styles.menuItem} role="menuitem" onClick={() => setOpen(false)}>
            Account settings
          </Link>
          <SignOutButton className={styles.menuItem}>Sign out</SignOutButton>
        </div>
      )}
    </div>
  );
}
