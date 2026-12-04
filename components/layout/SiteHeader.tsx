"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Globe, Layers, Search } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { navLinks } from "@/lib/content";
import styles from "@/styles/layout/site-header.module.css";
import { ROUTES, stripSlash } from "@/lib/routes";

/** Present when someone is signed in: swaps "Log in" for their account. */
export type HeaderAccount = { initials: string; preferredCurrency: string; image: string | null };

/** Pages that open on the dark mountain hero, where the bar floats on top in white. */
const OVERLAY_PATHS = ["/esim", "/guide"];

/** Pages that open on a light sky, where the bar floats on top in ink. */
const FLOAT_PATHS = ["/"];

const PLAN_MENU = [
  { href: ROUTES.destinations, label: "All eSIMs", hint: "Browse every destination", icon: Search },
  { href: ROUTES.countries, label: "Country eSIM", hint: "Data for a single destination", icon: Globe },
  { href: ROUTES.regions, label: "Regional eSIM", hint: "Many countries, one eSIM", icon: Layers },
  { href: ROUTES.global, label: "Global eSIM", hint: "One eSIM for multiple countries", icon: Globe },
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
  const float = FLOAT_PATHS.includes(path);
  const menuRoot = useRef<HTMLLIElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const mobileButton = useRef<HTMLButtonElement>(null);
  const [disclosure, setDisclosure] = useState<"hover" | "open" | null>(null);
  const plansOpen = disclosure !== null;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open && !plansOpen) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (plansOpen) menuButton.current?.focus();
      if (open) mobileButton.current?.focus();
      setDisclosure(null);
      setOpen(false);
    }
    function outside(event: PointerEvent) {
      if (!menuRoot.current?.contains(event.target as Node)) setDisclosure(null);
      if (!(event.target as Element).closest("header")) setOpen(false);
    }
    document.addEventListener("keydown", dismiss);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", dismiss);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open, plansOpen]);

  useEffect(() => {
    setOpen(false);
    setDisclosure(null);
  }, [pathname]);

  const close = () => { setOpen(false); setDisclosure(null); };
  const currencyPreference = account?.preferredCurrency ?? "CHF";
  const preferencesUrl = "/account/settings/?section=preferences";
  const preference = (
    <Link className={styles.locale} href={account ? preferencesUrl : `${ROUTES.login}?next=${encodeURIComponent(preferencesUrl)}`}
      aria-label={`Preferences: English, preferred currency ${currencyPreference}`} onClick={close}>
      <Globe /> EN · {currencyPreference} <ChevronDown />
    </Link>
  );

  return (
    <header
      className={styles.wrap}
      data-overlay={overlay || undefined}
      data-float={float || undefined}
      data-scrolled={scrolled || undefined}
      data-open={open || undefined}
    >
      <nav className={styles.bar} aria-label="Main">
        <Logo href="/" tone={overlay && !open ? "light" : "dark"} animated />

        <ul className={styles.links}>
          {navLinks.map((link) => (
            <li key={link.href} ref={link.menu ? menuRoot : undefined}
              onPointerEnter={link.menu ? (event) => { if (event.pointerType === "mouse") setDisclosure((current) => current ?? "hover"); } : undefined}
              onPointerLeave={link.menu ? () => setDisclosure((current) => current === "hover" ? null : current) : undefined}
              onBlur={link.menu ? (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDisclosure(null); } : undefined}>
              {link.menu ? (
                <button ref={menuButton} type="button" aria-expanded={plansOpen} aria-controls="esim-plans-menu"
                  className={styles.menuTrigger} data-active={isActive(link.href) || undefined}
                  onClick={() => setDisclosure((current) => current === "open" ? null : "open")}>
                  {link.label} <ChevronDown />
                </button>
              ) : <Link href={link.href} aria-current={isActive(link.href) ? "page" : undefined}>{link.label}</Link>}
              {link.menu && (
                <div id="esim-plans-menu" className={styles.menu} hidden={!plansOpen}>
                  {PLAN_MENU.map(({ href, label, hint, icon: Icon }) => (
                    <Link key={href} href={href} onClick={close}>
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
          {preference}
          {account ? (
            <Link href={ROUTES.accountHome} className={styles.login} aria-label="My account">
              <span className={styles.avatar}>
                <ProfileAvatar image={account.image} initials={account.initials} size={36} />
              </span>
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
          ref={mobileButton}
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
              {link.menu && <ul className={styles.sheetPlans}>{PLAN_MENU.slice(1).map(({ href, label }) => (
                <li key={href}><Link href={href} onClick={close}>{label}</Link></li>
              ))}</ul>}
            </li>
          ))}
        </ul>
        {preference}
        <Link href={ROUTES.destinations} className="btn btn--primary" onClick={close}>
          Get your eSIM
        </Link>
        {account ? (
          <Link href={ROUTES.accountHome} className="btn" onClick={close}>
            <span className={styles.avatar} aria-hidden="true">
              <ProfileAvatar image={account.image} initials={account.initials} size={36} />
            </span>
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
