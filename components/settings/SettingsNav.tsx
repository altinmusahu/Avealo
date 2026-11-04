"use client";

import { useEffect, useState } from "react";
import styles from "@/styles/settings/settings.module.css";

export const SETTINGS_SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "sign-in", label: "Sign-in methods" },
  { id: "sessions", label: "Active sessions" },
  { id: "preferences", label: "Preferences" },
  { id: "notifications", label: "Notifications" },
  { id: "delete", label: "Delete account", danger: true },
] as const;

/** Sticky section list; highlights whichever section is in view. */
export function SettingsNav() {
  const [active, setActive] = useState<string>(SETTINGS_SECTIONS[0].id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) setActive(visible[0].target.id);
      },
      // A band near the top of the viewport decides which section is "current".
      { rootMargin: "-30% 0px -60% 0px" },
    );
    for (const { id } of SETTINGS_SECTIONS) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <nav className={styles.nav} aria-label="Settings sections">
      <ul>
        {SETTINGS_SECTIONS.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className={styles.navLink}
              data-danger={"danger" in section || undefined}
              aria-current={active === section.id ? "true" : undefined}
              onClick={() => setActive(section.id)}
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
