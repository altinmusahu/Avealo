import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { DetailsCard, HistoryCard, PreparingCard, UsageCard } from "@/components/esim/EsimSections";
import styles from "@/styles/esim/esim-detail.module.css";
import { InstallCard } from "@/components/esim/InstallCard";
import { TopUpPicker } from "@/components/esim/TopUpPicker";
import type { EsimStatus } from "@/lib/generated/prisma/enums";
import { topUpService } from "@/server/container";
import { getEsim } from "@/server/modules/orders/account.queries";
import { describePlan } from "@/lib/format";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";

const STATUS: Record<EsimStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: "Active", tone: "green" },
  READY: { label: "Ready to install", tone: "blue" },
  PROVISIONING: { label: "Provisioning", tone: "yellow" },
  DEPLETED: { label: "Used up", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export async function generateMetadata({ params }: PageProps<"/[lang]/account/esims/[id]">): Promise<Metadata> {
  const { id } = await params;
  const user = await requireAccountUser(`/account/esims/${id}`);
  const esim = await getEsim(user.id, id);
  return { title: `${esim?.countryName ?? "eSIM"} eSIM` };
}

export default async function EsimPage({ params, searchParams }: PageProps<"/[lang]/account/esims/[id]">) {
  const [{ id }, { cancelled }] = await Promise.all([params, searchParams]);
  const user = await requireAccountUser(`/account/esims/${id}`);
  const esim = await getEsim(user.id, id);
  if (!esim) notFound();
  const topUps = await topUpService.options(user.id, id);

  const status = STATUS[esim.status];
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
      <nav aria-label="Breadcrumb">
        <ol className={styles.breadcrumb}>
          <li>
            <Link href="/account/esims">My eSIMs</Link>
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
            <Badge tone={status.tone}>{status.label}</Badge>
            {describePlan(esim.planName, esim.dataTotalMb, esim.validityDays)}
          </p>
        </div>
        <div className={styles.heroActions}>
          {lpa && (
            <a href="#install" className="btn btn--sm">
              Install help
            </a>
          )}
          {canTopUp && (
            <a href="#top-up" className="btn btn--primary btn--sm">
              Top up data
            </a>
          )}
        </div>
      </header>

      {cancelled === "1" && (
        <p className={styles.notice} role="status">
          Payment cancelled, you haven’t been charged.
        </p>
      )}

      <div className={styles.layout}>
        <div className={styles.column}>
          <UsageCard esim={esim} />
          <DetailsCard esim={esim} />
          <HistoryCard esim={esim} />
        </div>

        <div className={styles.column}>
          {lpa && qrSvg && <InstallCard lpaString={lpa} qrSvg={qrSvg} />}
          {esim.status === "PROVISIONING" && <PreparingCard />}
          {canTopUp && <TopUpPicker esimId={esim.id} options={topUps} />}
        </div>
      </div>
    </main>
  );
}
