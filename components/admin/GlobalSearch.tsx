"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ADMIN_PATHS } from "@/lib/admin/url";
import styles from "@/styles/admin/overview.module.css";
import { SearchIcon } from "./icons";

/** Routes a query to the right list: ICCIDs to eSIMs, everything else to orders. "/" focuses it. */
export function GlobalSearch() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = input.current?.value.trim();
    if (!q) return;
    const isIccid = /^[\d\s]{12,}$/.test(q);
    const path = isIccid ? ADMIN_PATHS.esims : ADMIN_PATHS.orders;
    router.push(`${path}?q=${encodeURIComponent(q)}`);
  }

  return (
    <form className={styles.search} onSubmit={onSubmit} role="search">
      <SearchIcon />
      <input ref={input} type="search" placeholder="Search order #, email or ICCID" aria-label="Search orders, emails or ICCIDs" />
      <kbd>/</kbd>
    </form>
  );
}
