import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import credits from "@/lib/destination-photo-credits.json";
import { buildMetadata } from "@/lib/seo";
import styles from "@/styles/plans/image-credits.module.css";
export const generateMetadata = () =>
  buildMetadata({
    title: "Image credits",
    description:
      "Photographers and image licenses for Avealo destination photography.",
    path: "/image-credits/",
    index: false,
  });
export default function ImageCredits() {
  return (
    <div className={`container ${styles.page}`}>
      <Link href="/esim/">← Back to destinations</Link>
      <h1>Image credits</h1>
      <p>
        Thank you to the photographers who bring these destinations to life.
        Images are displayed in cropped frames; the downloaded originals are
        available through the source links.
      </p>
      <ul>
        {credits.map((credit) => (
          <li key={credit.destination}>
            <Image
              src={credit.image}
              alt={credit.title}
              width={160}
              height={110}
            />
            <div>
              <h2>{credit.title}</h2>
              <p>{credit.author}</p>
              <a href={credit.source}>Original photograph</a>
              <span> · </span>
              <a href={credit.licenseUrl}>{credit.license}</a>
            </div>
          </li>
        ))}
      </ul>
      <p>
        Additional destination and flight photography:{" "}
        <a href="https://unsplash.com/">Unsplash</a>, under the{" "}
        <a href="https://unsplash.com/license">Unsplash License</a>. Flags:{" "}
        <a href="https://flagcdn.com/">FlagCDN</a>.
      </p>
    </div>
  );
}
