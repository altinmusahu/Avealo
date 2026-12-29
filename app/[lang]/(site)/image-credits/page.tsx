import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import credits from "@/lib/destination-photo-credits.json";
import { ArrowLeft } from "@/components/ui/icons";
import { rich } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import { buildMetadata } from "@/lib/seo";
import styles from "@/styles/plans/image-credits.module.css";
export async function generateMetadata() {
  const { imageCredits: t } = await getMessages();
  return buildMetadata({
    title: t.metaTitle,
    description: t.metaDescription,
    path: "/image-credits/",
    index: false,
  });
}
const external = (href: string) => (text: string) => <a href={href}>{text}</a>;
export default async function ImageCredits() {
  const { imageCredits: t } = await getMessages();
  return (
    <div className={`container ${styles.page}`}>
      <Link href="/esim/">
        <ArrowLeft />
        {t.back}
      </Link>
      <h1>{t.metaTitle}</h1>
      <p>
        {t.intro}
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
              <a href={credit.source}>{t.original}</a>
              <span> · </span>
              <a href={credit.licenseUrl}>{credit.license}</a>
            </div>
          </li>
        ))}
      </ul>
      <p>
        {rich(t.more, {
          unsplash: external("https://unsplash.com/"),
          license: external("https://unsplash.com/license"),
          flags: external("https://flagcdn.com/"),
        })}
      </p>
    </div>
  );
}
