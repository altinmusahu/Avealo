"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { api } from "@/lib/api";
import { ADMIN_PATHS } from "@/lib/admin/url";
import styles from "@/styles/admin/shell.module.css";
import {
  ChatIcon,
  GridIcon,
  LogoutIcon,
  PulseIcon,
  ReceiptIcon,
  SimIcon,
  TagIcon,
  TicketIcon,
  TruckIcon,
  UsersIcon,
} from "./icons";

type Props = {
  name: string;
  initials: string;
  counts: { orders: number; webhooks: number; support: number; fulfilments: number };
};

const SECTIONS = [
  {
    title: "Operate",
    links: [
      { href: ADMIN_PATHS.overview, label: "Overview", Icon: GridIcon },
      { href: ADMIN_PATHS.orders, label: "Orders", Icon: ReceiptIcon, count: "orders" },
      { href: ADMIN_PATHS.fulfilment, label: "Fulfilment", Icon: TruckIcon, count: "fulfilments" },
      { href: ADMIN_PATHS.esims, label: "eSIMs", Icon: SimIcon },
      { href: ADMIN_PATHS.customers, label: "Customers", Icon: UsersIcon },
      { href: ADMIN_PATHS.support, label: "Support chat", Icon: ChatIcon, count: "support" },
    ],
  },
  {
    title: "Catalog",
    links: [
      { href: ADMIN_PATHS.plans, label: "Plans & pricing", Icon: TagIcon },
      { href: ADMIN_PATHS.coupons, label: "Coupons", Icon: TicketIcon },
    ],
  },
  {
    title: "System",
    links: [{ href: ADMIN_PATHS.webhooks, label: "Webhooks", Icon: PulseIcon, count: "webhooks" }],
  },
] as const;

export function AdminSidebar({ name, initials, counts }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  // Compare without trailing slashes: "/orders" and "/orders/" are the same page.
  const current = pathname.replace(/\/+$/, "") || "/";
  const isActive = (href: string) => {
    const target = href.replace(/\/+$/, "") || "/";
    return target === "/" ? current === "/" : current === target || current.startsWith(`${target}/`);
  };

  async function signOut() {
    setSigningOut(true);
    await api("/admin/auth/logout", { method: "POST" });
    router.replace(ADMIN_PATHS.login);
    router.refresh();
  }

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <Logo href={ADMIN_PATHS.overview} />
        <span className={styles.adminTag}>ADMIN</span>
      </div>

      <nav className={styles.nav} aria-label="Admin">
        {SECTIONS.map((section) => (
          <div key={section.title} style={{ display: "contents" }}>
            <p className={styles.section}>{section.title}</p>
            {section.links.map((link) => {
              const count = "count" in link ? counts[link.count] : 0;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={styles.link}
                  aria-current={isActive(link.href) ? "page" : undefined}
                >
                  <link.Icon />
                  {link.label}
                  {count > 0 && <span className={styles.count}>{count > 99 ? "99+" : count}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className={styles.user}>
        <span className={styles.avatar}>{initials}</span>
        <div className={styles.userText}>
          <p className={styles.userName}>{name}</p>
          <p className={styles.userRole}>ADMIN role</p>
        </div>
        <button
          type="button"
          className={styles.signOut}
          onClick={signOut}
          disabled={signingOut}
          aria-label="Sign out"
          title="Sign out"
        >
          <LogoutIcon />
        </button>
      </div>
    </aside>
  );
}
