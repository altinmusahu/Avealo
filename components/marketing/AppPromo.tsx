import Image from "next/image";
import { AppleLogo, PlayLogo } from "@/components/ui/icons";
import styles from "@/styles/marketing/app-promo.module.css";

function listingUrl(value: string | undefined, isListing: (url: URL) => boolean) {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || !isListing(url)) return undefined;
  return url.href;
}

export function AppPromo() {
  const stores = [
    {
      name: "App Store",
      caption: "Download on the",
      icon: AppleLogo,
      href: listingUrl(process.env.APP_STORE_URL, (url) =>
        url.host === "apps.apple.com" &&
        /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/.test(url.pathname),
      ),
    },
    {
      name: "Google Play",
      caption: "Get it on",
      icon: PlayLogo,
      href: listingUrl(process.env.GOOGLE_PLAY_URL, (url) =>
        url.host === "play.google.com" &&
        url.pathname === "/store/apps/details" &&
        Boolean(url.searchParams.get("id")),
      ),
    },
  ];
  const unavailable = stores.filter((store) => !store.href);

  return (
    <section className={`container ${styles.section}`} id="app" aria-labelledby="app-title">
      <div className={styles.banner}>
        <Image src="/images/backg.png" alt="" fill sizes="(max-width: 1200px) 100vw, 1100px" className={styles.photo} />
        <div className={styles.copy}>
          <h2 id="app-title">Your eSIMs, in your pocket.</h2>
          <p>Buy, install and top up in a few taps. Track your data live and get alerts before you run out.</p>
          <div className={styles.stores} role="group" aria-label="Mobile app stores">
            {stores.map(({ name, caption, icon: Icon, href }) => {
              const badge = (
                <>
                  <Icon />
                  <span>
                    <small>{caption}</small>
                    <strong>{name}</strong>
                  </span>
                </>
              );
              return href ? (
                <a key={name} className={styles.store} href={href}>
                  {badge}
                </a>
              ) : (
                <button key={name} className={styles.store} type="button" disabled>
                  {badge}
                </button>
              );
            })}
          </div>
          {unavailable.length > 0 && (
            <p className={styles.availability}>
              {unavailable.length === stores.length
                ? "Mobile apps coming soon."
                : `Coming soon to ${unavailable[0].name}.`}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
