"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import { useMessages } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import styles from "@/styles/ui/carousel.module.css";

/**
 * A horizontal slider over a server-rendered list. Cards snap into place,
 * swipe on touch, and page with the arrows or dots. The list keeps its own
 * markup; set the per-view count with `--carousel-per-view` on the track.
 */
export function Carousel({ label, children }: { label: string; children: React.ReactNode }) {
  const t = useMessages().ui.carousel;
  const trackRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const total = Math.max(1, Math.round(track.scrollWidth / track.clientWidth));
    setPages(total);
    setPage(Math.min(total - 1, Math.round(Math.abs(track.scrollLeft) / track.clientWidth)));
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    track.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener("scroll", measure);
    };
  }, [measure]);

  const goTo = (index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Right-to-left lists scroll from 0 into negative numbers.
    const sign = getComputedStyle(track).direction === "rtl" ? -1 : 1;
    track.scrollTo({ left: sign * index * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className={styles.carousel} role="region" aria-roledescription={t.role} aria-label={label}>
      <div ref={trackRef} className={styles.track}>
        {children}
      </div>

      {pages > 1 && (
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.arrow}
            onClick={() => goTo(page - 1)}
            disabled={page === 0}
            aria-label={t.previous}
          >
            <ArrowLeft />
          </button>
          <div className={styles.dots}>
            {Array.from({ length: pages }, (_, index) => (
              <button
                key={index}
                type="button"
                aria-label={format(t.page, { page: index + 1, pages })}
                aria-current={index === page || undefined}
                onClick={() => goTo(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className={styles.arrow}
            onClick={() => goTo(page + 1)}
            disabled={page >= pages - 1}
            aria-label={t.next}
          >
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
