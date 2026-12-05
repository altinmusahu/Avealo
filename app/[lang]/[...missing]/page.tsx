import { notFound } from "next/navigation";

/**
 * Any path that matches no page (/de/nope/) renders the 404 inside the
 * language's root layout, in place of a bare global 404.
 */
export default function MissingPage() {
  notFound();
}
