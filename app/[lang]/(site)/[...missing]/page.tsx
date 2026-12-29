import { notFound } from "next/navigation";

/* The browser tab takes its title from the page, not from not-found.tsx. */
export { notFoundMetadata as generateMetadata } from "@/components/layout/NotFoundPage";

/**
 * Any path that matches no page (/de/nope/) shows the 404 inside the site, in
 * the visitor's language, in place of a bare global one.
 */
export default function MissingPage() {
  notFound();
}
