"use client";

import { useEffect } from "react";

/**
 * Fades in every element marked with `data-reveal` the first time it scrolls
 * into view. One observer for the whole page keeps sections as server
 * components. Hidden state only applies when scripting is on (see globals.css).
 */
export function RevealObserver() {
  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>(
      "[data-reveal]:not([data-reveal='visible'])",
    );

    if (!("IntersectionObserver" in window)) {
      targets.forEach((el) => (el.dataset.reveal = "visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "visible";
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return null;
}
