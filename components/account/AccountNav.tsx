"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import styles from "./AccountNav.module.css";

const TABS = [
  { href: "/account", label: "Overview" },
  { href: "/account/esims", label: "My eSIMs" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/settings", label: "Settings" },
];

type Props = {
  name: string | null;
  email: string;
  initials: string;
};

export function AccountNav({ name, email, initials }: Props) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/account" ? pathname === href : pathname.startsWith(href);

  return (
    <header className={styles.wrap}>
      <nav className={styles.bar} aria-label="Account">
        <Logo href="/" className={styles.logo} />

        <ul className={styles.tabs}>
          {TABS.map((tab) => (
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
          <Link href="/account/buy" className={`btn btn--red btn--sm ${styles.buy}`}>
            Buy an eSIM
          </Link>
          <AvatarMenu name={name} email={email} initials={initials} />
        </div>
      </nav>
    </header>
  );
}

function AvatarMenu({ name, email, initials }: Props) {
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
        {initials}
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
