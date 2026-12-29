import { Link } from "@/lib/i18n/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { getMessages } from "@/lib/i18n/server";
import { breadcrumbSchema } from "@/lib/schema";
import styles from "@/styles/ui/breadcrumb.module.css";

export type Crumb = { label: string; href: string };

/**
 * Visible breadcrumb trail plus its BreadcrumbList structured data. The last
 * item is the current page (rendered as text, but its href is still used as
 * its URL in the schema).
 */
export async function Breadcrumb({
  items,
  align = "start",
  tone = "dark",
}: {
  items: Crumb[];
  align?: "start" | "center";
  /** "light" for white text on a photo hero. */
  tone?: "dark" | "light";
}) {
  const { ui } = await getMessages();
  return (
    <nav aria-label={ui.breadcrumb}>
      <ol className={styles.list} data-align={align} data-tone={tone}>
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
      <JsonLd data={await breadcrumbSchema(items.map((item) => ({ label: item.label, path: item.href })))} />
    </nav>
  );
}
