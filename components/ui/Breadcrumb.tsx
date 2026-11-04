import Link from "next/link";
import styles from "@/styles/ui/breadcrumb.module.css";

/** The last item is the current page; earlier ones need an href. */
export function Breadcrumb({
  items,
  align = "start",
}: {
  items: { label: string; href?: string }[];
  align?: "start" | "center";
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={styles.list} data-align={align}>
        {items.map((item, index) =>
          index === items.length - 1 ? (
            <li key={item.label} aria-current="page">
              {item.label}
            </li>
          ) : (
            <li key={item.label}>
              <Link href={item.href ?? "/"}>{item.label}</Link>
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}
