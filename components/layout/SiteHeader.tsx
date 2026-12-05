"use client";

import { useEffect, useRef, useState } from "react";
import { LanguageMenu } from "@/components/layout/LanguageMenu";
import { ChevronDown, Globe, Layers, Search } from "@/components/ui/icons";
import { Logo } from "@/components/ui/Logo";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { navLinks } from "@/lib/content";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { Link, usePathname } from "@/lib/i18n/navigation";
import { localizePath } from "@/lib/i18n/paths";
import styles from "@/styles/layout/site-header.module.css";
import { ROUTES, stripSlash } from "@/lib/routes";

/** Present when someone is signed in: swaps "Log in" for their account. */
export type HeaderAccount = { initials: string; preferredCurrency: string; image: string | null };

/** Pages that open on the dark mountain hero, where the bar floats on top in white. */
const OVERLAY_PATHS = ["/esim", "/guide"];

/** Pages that open on a light sky, where the bar floats on top in ink. */
const FLOAT_PATHS = ["/"];

/** Labels come from nav.planMenu.<key> in the language files. */
const PLAN_MENU = [
  { href: ROUTES.destinations, key: "all", icon: Search },
  { href: ROUTES.countries, key: "countries", icon: Globe },
  { href: ROUTES.regions, key: "regions", icon: Layers },
  { href: ROUTES.global, key: "global", icon: Globe },
] as const;

export function SiteHeader({ account }: { account?: HeaderAccount | null }) {
  const t = useMessages().nav;
  const locale = useLocale();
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
  const preference = (
    <LanguageMenu currency={account?.preferredCurrency ?? "CHF"} signedIn={Boolean(account)}
      triggerClassName={styles.locale} onNavigate={close} />
  );

  return (
    <header
      className={styles.wrap}
      data-overlay={overlay || undefined}
      data-float={float || undefined}
      data-scrolled={scrolled || undefined}
      data-open={open || undefined}
    >
      <nav className={styles.bar} aria-label={t.ariaLabel}>
        <Logo href={localizePath(ROUTES.home, locale)} tone={overlay && !open ? "light" : "dark"} animated />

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
                  {t.links[link.key]} <ChevronDown />
                </button>
              ) : <Link href={link.href} aria-current={isActive(link.href) ? "page" : undefined}>{t.links[link.key]}</Link>}
              {link.menu && (
                <div id="esim-plans-menu" className={styles.menu} hidden={!plansOpen}>
                  {PLAN_MENU.map(({ href, key, icon: Icon }) => (
                    <Link key={href} href={href} onClick={close}>
                      <span className={styles.menuIcon}>
                        <Icon width={16} height={16} />
                      </span>
                      <span>
                        <strong>{t.planMenu[key].label}</strong>
                        <small>{t.planMenu[key].hint}</small>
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
            <Link href={ROUTES.accountHome} className={styles.login} aria-label={t.myAccount}>
              <span className={styles.avatar}>
                <ProfileAvatar image={account.image} initials={account.initials} size={36} />
              </span>
            </Link>
          ) : (
            <Link href={ROUTES.login} className={styles.login}>
              {t.logIn}
            </Link>
          )}
          {/* Until the apps are live, the main button opens the catalogue instead of disabled store links. */}
          <Link href={ROUTES.destinations} className={styles.app}>
            <Search width={16} height={16} /> {t.findEsim}
          </Link>
        </div>

        <button
          type="button"
          ref={mobileButton}
          className={styles.toggle}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t.closeMenu : t.openMenu}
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
                {t.links[link.key]}
              </Link>
              {link.menu && <ul className={styles.sheetPlans}>{PLAN_MENU.slice(1).map(({ href, key }) => (
                <li key={href}><Link href={href} onClick={close}>{t.planMenu[key].label}</Link></li>
              ))}</ul>}
            </li>
          ))}
        </ul>
        {preference}
        <Link href={ROUTES.destinations} className="btn btn--primary" onClick={close}>
          {t.getEsim}
        </Link>
        {account ? (
          <Link href={ROUTES.accountHome} className="btn" onClick={close}>
            <span className={styles.avatar} aria-hidden="true">
              <ProfileAvatar image={account.image} initials={account.initials} size={36} />
            </span>
            {t.myAccount}
          </Link>
        ) : (
          <div className={styles.sheetAuth}>
            <Link href={ROUTES.login} className="btn">
              {t.logIn}
            </Link>
            <Link href={ROUTES.signUp} className="btn">
              {t.signUp}
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
