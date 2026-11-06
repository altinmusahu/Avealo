"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Globe, Smartphone } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { navLinks } from "@/lib/content";
import styles from "@/styles/layout/site-header.module.css";
import { ROUTES, stripSlash } from "@/lib/routes";

/** Present when someone is signed in: swaps "Log in" for their account. */
export type HeaderAccount = { initials: string };

export function SiteHeader({ account }: { account?: HeaderAccount | null }) {
  const pathname = usePathname();
  const isActive = (href: string) => {
    const [path, base] = [stripSlash(pathname), stripSlash(href)];
    return path === base || path.startsWith(`${base}/`);
  };
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const close = () => setOpen(false);

  return (
    <header className={styles.wrap}>
      <nav
        className={styles.bar}
        data-scrolled={scrolled || undefined}
        data-open={open || undefined}
        aria-label="Main"
      >
        <Logo href="/" />

        <ul className={styles.links}>
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className={styles.actions}>
          <span
            className={styles.locale}
            aria-label="Language English, prices in Swiss francs"
          >
            <Globe /> EN · CHF
          </span>
          {account ? (
            <Link href={ROUTES.account} className={styles.account}>
              My account
              <span className={styles.avatar} aria-hidden="true">
                {account.initials}
              </span>
            </Link>
          ) : (
            <Link href={ROUTES.login} className={styles.login}>
              Log in
            </Link>
          )}
          <Link href="/#app" className="btn btn--primary btn--sm">
            <Smartphone width={17} height={19} /> Get the app
          </Link>
        </div>

        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <span />
          <span />
        </button>
      </nav>

      <div id="mobile-menu" className={styles.sheet} hidden={!open}>
        <ul>
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link href={link.href} onClick={close}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        <Link
          href={ROUTES.destinations}
          className="btn btn--primary"
          onClick={close}
        >
          Get your eSIM
        </Link>
        {account ? (
          <Link href={ROUTES.account} className="btn" onClick={close}>
            My account
          </Link>
        ) : (
          <div className={styles.sheetAuth}>
            <Link href={ROUTES.login} className="btn">
              Log in
            </Link>
            <Link href={ROUTES.signUp} className="btn">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
