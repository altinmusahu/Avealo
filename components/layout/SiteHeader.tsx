"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, Globe, Layers, Search } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { navLinks } from "@/lib/content";
import styles from "@/styles/layout/site-header.module.css";
import { ROUTES, esimPath, stripSlash } from "@/lib/routes";

/** Present when someone is signed in: swaps "Log in" for their account. */
export type HeaderAccount = { initials: string };

/** Pages that open on the dark mountain hero, where the bar floats on top in white. */
const OVERLAY_PATHS = ["/", "/esim"];

const PLAN_MENU = [
  { href: `${ROUTES.destinations}?type=country`, label: "Country eSIM", hint: "One country, best price", icon: Globe },
  { href: `${ROUTES.destinations}?type=super`, label: "Regional eSIM", hint: "Many countries, one eSIM", icon: Layers },
  { href: esimPath("global"), label: "Global eSIM", hint: "One eSIM for multiple countries", icon: Globe },
];

export function SiteHeader({ account }: { account?: HeaderAccount | null }) {
  const pathname = usePathname();
  const path = stripSlash(pathname);
  const isActive = (href: string) => {
    if (href.includes("#")) return false;
    const base = stripSlash(href.split("?")[0]);
    return base !== "/" && (path === base || path.startsWith(`${base}/`));
  };
  // Destination pages (/esim/germany/) open on a navy band too.
  const overlay = OVERLAY_PATHS.includes(path) || path.startsWith(`${stripSlash(ROUTES.destinations)}/`);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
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
    <header
      className={styles.wrap}
      data-overlay={overlay || undefined}
      data-scrolled={scrolled || undefined}
      data-open={open || undefined}
    >
      <nav className={styles.bar} aria-label="Main">
        <Logo href="/" tone={overlay && !open ? "light" : "dark"} animated />

        <ul className={styles.links}>
          {navLinks.map((link) => (
            <li key={link.href} className={link.menu ? styles.hasMenu : undefined}>
              <Link href={link.href} aria-current={isActive(link.href) ? "page" : undefined}>
                {link.label}
                {link.menu && <ChevronDown />}
              </Link>
              {link.menu && (
                <div className={styles.menu}>
                  {PLAN_MENU.map(({ href, label, hint, icon: Icon }) => (
                    <Link key={href} href={href}>
                      <span className={styles.menuIcon}>
                        <Icon width={16} height={16} />
                      </span>
                      <span>
                        <strong>{label}</strong>
                        <small>{hint}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>

        <div className={styles.actions}>
          <span className={styles.locale} aria-label="Language English, prices in Swiss francs">
            <Globe /> EN · CHF <ChevronDown />
          </span>
          {account ? (
            <Link href={ROUTES.accountHome} className={styles.login} aria-label="My account">
              <span className={styles.avatar}>{account.initials}</span>
            </Link>
          ) : (
            <Link href={ROUTES.login} className={styles.login}>
              Log in
            </Link>
          )}
          {/* Until the apps are live, the main button opens the catalogue instead of disabled store links. */}
          <Link href={ROUTES.destinations} className={styles.app}>
            <Search width={16} height={16} /> Find an eSIM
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
        <Link href={ROUTES.destinations} className="btn btn--primary" onClick={close}>
          Get your eSIM
        </Link>
        {account ? (
          <Link href={ROUTES.accountHome} className="btn" onClick={close}>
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
