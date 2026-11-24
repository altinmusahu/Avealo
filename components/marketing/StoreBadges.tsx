import { AppleLogo, PlayLogo } from "@/components/ui/icons";
import type { AppStoreLinks } from "@/lib/app-stores";
import styles from "@/styles/marketing/store-badges.module.css";

const STORES = [
  { key: "appStore", name: "App Store", caption: "Download on the", icon: AppleLogo },
  { key: "googlePlay", name: "Google Play", caption: "Get it on", icon: PlayLogo },
] as const;

/**
 * App Store and Google Play badges. A store without a listing yet keeps its
 * logo but reads "Coming soon" and isn't clickable.
 */
export function StoreBadges({
  links,
  tone = "light",
  className = "",
}: {
  links: AppStoreLinks;
  /** "light": white badges on a dark banner. "glass": see-through badges on a photo. */
  tone?: "light" | "glass";
  className?: string;
}) {
  return (
    <ul className={`${styles.stores} ${className}`} data-tone={tone} aria-label="Avealo mobile app">
      {STORES.map(({ key, name, caption, icon: Icon }) => {
        const href = links[key];
        const content = (
          <>
            <Icon width={22} height={22} />
            <span>
              <small>{href ? caption : "Coming soon"}</small>
              <strong>{name}</strong>
            </span>
          </>
        );
        return (
          <li key={key}>
            {href ? (
              <a className={styles.store} href={href}>
                {content}
              </a>
            ) : (
              <span className={styles.store} data-soon aria-label={`${name}: coming soon`}>
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
