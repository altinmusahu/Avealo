import type { TileTone } from "@/lib/content";
import styles from "@/styles/ui/code-tile.module.css";

type CodeTileProps = {
  code: string;
  tone: TileTone;
  size?: "xs" | "sm" | "md";
  shape?: "circle" | "square";
  className?: string;
};

/** The airport/region code badge ("ZRH", "EU") used across the site. */
export function CodeTile({ code, tone, size = "md", shape = "square", className }: CodeTileProps) {
  return (
    <span
      className={`${styles.tile} ${className ?? ""}`}
      data-tone={tone}
      data-size={size}
      data-shape={shape}
      aria-hidden="true"
    >
      {code}
    </span>
  );
}
