import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { PageMessages } from "@/components/i18n/PageMessages";
import { notFoundMetadata } from "@/components/layout/NotFoundPage";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { DetailsCard, HistoryCard, PreparingCard, UsageCard } from "@/components/esim/EsimSections";
import styles from "@/styles/esim/esim-detail.module.css";
import { InstallCard } from "@/components/esim/InstallCard";
import { TopUpPicker } from "@/components/esim/TopUpPicker";
import type { EsimStatus } from "@/lib/generated/prisma/enums";
import { topUpService } from "@/server/container";
import { getEsim } from "@/server/modules/orders/account.queries";
import { format } from "@/lib/i18n/format";
import { getMessages, getUnits } from "@/lib/i18n/server";
import { getPlanNames } from "@/server/modules/catalogue/localized";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";

const TONE: Record<EsimStatus, BadgeTone> = {
  ACTIVE: "green",
  READY: "blue",
  PROVISIONING: "yellow",
  DEPLETED: "neutral",
  EXPIRED: "neutral",
  CANCELLED: "neutral",
};

export async function generateMetadata({ params }: PageProps<"/[lang]/account/esims/[id]">): Promise<Metadata> {
  const { id } = await params;
  const user = await requireAccountUser(`/account/esims/${id}`);
  const [esim, names, { esims }] = await Promise.all([getEsim(user.id, id), getPlanNames(), getMessages()]);
  if (!esim) return notFoundMetadata();
  return { title: format(esims.detail.title, { name: names.destination(esim.countryName, esim.flagCode) }) };
}

export default async function EsimPage({ params, searchParams }: PageProps<"/[lang]/account/esims/[id]">) {
  const [{ id }, { cancelled }] = await Promise.all([params, searchParams]);
  const user = await requireAccountUser(`/account/esims/${id}`);
  const [found, names, { esims: t, accountNav, ui }, u] = await Promise.all([getEsim(user.id, id), getPlanNames(), getMessages(), getUnits()]);
  if (!found) notFound();
  const esim = { ...found, countryName: names.destination(found.countryName, found.flagCode), planName: names.tier(found.planName) };
  const topUps = await topUpService.options(user.id, id);

  // Only installable eSIMs get a QR code and install steps.
  const lpa = esim.status === "ACTIVE" || esim.status === "READY" ? esim.lpaString : null;
  const canTopUp = topUps.length > 0;
  const qrSvg = lpa
    ? await QRCode.toString(lpa, {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "M",
        color: { dark: "#0b1324", light: "#ffffff00" },
      })
    : null;

  return (
    <main className={`container ${styles.page}`}>
      <nav aria-label={ui.breadcrumb}>
        <ol className={styles.breadcrumb}>
          <li>
            <Link href="/account/esims">{accountNav.esims}</Link>
          </li>
          <li aria-current="page">{esim.countryName}</li>
        </ol>
      </nav>

      <header className={styles.hero}>
        <span className={styles.heroTile} data-tone={esim.tone} aria-hidden="true">
          {esim.code}
        </span>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>
            <span className="display">{esim.countryName}</span> <span className="accent">eSIM</span>
          </h1>
          <p className={styles.heroMeta}>
            <Badge tone={TONE[esim.status]}>{t.status[esim.status]}</Badge>
            {u.describe(esim.planName, esim.dataTotalMb, esim.validityDays)}
          </p>
        </div>
        <div className={styles.heroActions}>
          {lpa && (
            <a href="#install" className="btn btn--sm">
              {t.detail.installHelp}
            </a>
          )}
          {canTopUp && (
            <a href="#top-up" className="btn btn--primary btn--sm">
              {t.detail.topUp}
            </a>
          )}
        </div>
      </header>

      {cancelled === "1" && (
        <p className={styles.notice} role="status">
          {t.detail.cancelled}
        </p>
      )}

      <div className={styles.layout}>
        <div className={styles.column}>
          <UsageCard esim={esim} />
          <DetailsCard esim={esim} />
          <HistoryCard esim={esim} />
        </div>

        <div className={styles.column}>
          <PageMessages namespaces={["install", "topUp", "payment"]}>
            {lpa && qrSvg && <InstallCard lpaString={lpa} qrSvg={qrSvg} />}
            {esim.status === "PROVISIONING" && <PreparingCard />}
            {canTopUp && <TopUpPicker esimId={esim.id} options={topUps} />}
          </PageMessages>
        </div>
      </div>
    </main>
  );
}
