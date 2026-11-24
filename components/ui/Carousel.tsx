"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import styles from "@/styles/ui/carousel.module.css";

/**
 * A horizontal slider over a server-rendered list. Cards snap into place,
 * swipe on touch, and page with the arrows or dots. The list keeps its own
 * markup; set the per-view count with `--carousel-per-view` on the track.
 */
export function Carousel({ label, children }: { label: string; children: React.ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const total = Math.max(1, Math.round(track.scrollWidth / track.clientWidth));
    setPages(total);
    setPage(Math.min(total - 1, Math.round(track.scrollLeft / track.clientWidth)));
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
    track.scrollTo({ left: index * track.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className={styles.carousel} role="region" aria-roledescription="carousel" aria-label={label}>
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
            aria-label="Previous destinations"
          >
            <ArrowLeft />
          </button>
          <div className={styles.dots}>
            {Array.from({ length: pages }, (_, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Show page ${index + 1} of ${pages}`}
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
            aria-label="Next destinations"
          >
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
