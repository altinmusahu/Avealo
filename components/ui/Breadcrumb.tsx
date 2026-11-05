import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbSchema } from "@/lib/schema";
import styles from "@/styles/ui/breadcrumb.module.css";

export type Crumb = { label: string; href: string };

/**
 * Visible breadcrumb trail plus its BreadcrumbList structured data. The last
 * item is the current page (rendered as text, but its href is still used as
 * its URL in the schema).
 */
export function Breadcrumb({ items, align = "start" }: { items: Crumb[]; align?: "start" | "center" }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className={styles.list} data-align={align}>
        {items.map((item, index) =>
          index === items.length - 1 ? (
            <li key={item.href} aria-current="page">
              {item.label}
            </li>
          ) : (
            <li key={item.href}>
              <Link href={item.href}>{item.label}</Link>
            </li>
          ),
        )}
      </ol>
      <JsonLd data={breadcrumbSchema(items.map((item) => ({ label: item.label, path: item.href })))} />
    </nav>
  );
}
