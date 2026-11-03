"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { navLinks } from "@/lib/content";
import { Logo } from "./Logo";
import styles from "./Navbar.module.css";

/** Present when someone is signed in: swaps "Log in / Sign up" for their account. */
export type NavbarAccount = { initials: string };

export function Navbar({ account }: { account?: NavbarAccount | null }) {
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

  const close = () => setOpen(false);

  return (
    <header className={styles.wrap}>
      <nav
        className={styles.bar}
        data-scrolled={scrolled || undefined}
        data-open={open || undefined}
        aria-label="Main"
      >
        <Logo />

        <ul className={styles.links}>
          {navLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>

        <div className={styles.auth}>
          {account ? (
            <Link href="/account" className={styles.account}>
              My account
              <span className={styles.avatar} aria-hidden="true">
                {account.initials}
              </span>
            </Link>
          ) : (
            <>
              <Link href="/login" className={styles.login}>
                Log in
              </Link>
              <Link href="/sign-up" className={`btn btn--sm ${styles.signUp}`}>
                Sign up
              </Link>
            </>
          )}
        </div>

        <a href="#plans" className={`btn btn--red btn--sm ${styles.cta}`}>
          Get your eSIM
        </a>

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

      <div id="mobile-menu" className={styles.sheet} data-open={open || undefined} hidden={!open}>
        <ul>
          {navLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href} onClick={close}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <a href="#plans" className="btn btn--red" onClick={close}>
          Get your eSIM
        </a>
        {account ? (
          <Link href="/account" className="btn" onClick={close}>
            My account
          </Link>
        ) : (
          <div className={styles.sheetAuth}>
            <Link href="/login" className="btn">
              Log in
            </Link>
            <Link href="/sign-up" className="btn">
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
