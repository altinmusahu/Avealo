import "server-only";

/** Store listing links, or `undefined` while an app isn't published there yet. */
export type AppStoreLinks = { appStore?: string; googlePlay?: string };

function listingUrl(value: string | undefined, isListing: (url: URL) => boolean) {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || !isListing(url)) return undefined;
  return url.href;
}

/** Reads APP_STORE_URL / GOOGLE_PLAY_URL, accepting only genuine store listing URLs. */
export function appStoreLinks(): AppStoreLinks {
  return {
    appStore: listingUrl(
      process.env.APP_STORE_URL,
      (url) => url.host === "apps.apple.com" && /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/.test(url.pathname),
    ),
    googlePlay: listingUrl(
      process.env.GOOGLE_PLAY_URL,
      (url) =>
        url.host === "play.google.com" &&
        url.pathname === "/store/apps/details" &&
        Boolean(url.searchParams.get("id")),
    ),
  };
}
