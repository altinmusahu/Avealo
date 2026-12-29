import { Link } from "@/lib/i18n/navigation";
import { DeviceChecker } from "@/components/devices/DeviceChecker";
import { PageMessages } from "@/components/i18n/PageMessages";
import { DialerPhone } from "@/components/devices/DialerPhone";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Lock } from "@/components/ui/icons";
import { rich } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";
import styles from "@/styles/devices/devices.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const generateMetadata = () => pageMetadata("devices");

/** Only our own plan pages, e.g. /esim/kosovo/?plan=balkans-10gb, so `back` can't send people off-site. */
const PLAN_PATH = /^\/esim\/[a-z0-9-]+\/(?:\?plan=[A-Za-z0-9-]+)?$/;

export default async function CompatibleDevicesPage({ searchParams }: PageProps<"/[lang]/compatible-devices">) {
  const [{ back }, { devices: t, ui }] = await Promise.all([searchParams, getMessages()]);
  const backToPlan = typeof back === "string" && PLAN_PATH.test(back) ? back : null;

  return (
    <div className={`container ${page.page} ${styles.narrow}`}>
      <div className={styles.hero}>
        <div>
          <Breadcrumb
            items={[
              { label: ui.home, href: ROUTES.home },
              { label: t.title, href: ROUTES.devices },
            ]}
          />
          <p className="eyebrow">{t.title}</p>
          <h1 className={`display ${styles.title}`}>
            {t.heading}
            <br />
            <span className="accent">{t.headingAccent}</span>
          </h1>
          <p className={styles.lede}>
            {rich(t.lede, { strong: (text) => <strong>{text}</strong> })}
          </p>

          {backToPlan && (
            <Link href={backToPlan} className={`btn btn--navy ${styles.backToPlan}`}>
              {t.backToPlan}
            </Link>
          )}

          <div className={styles.unlocked}>
            <span className={styles.unlockedIcon} aria-hidden="true">
              <Lock />
            </span>
            <span>
              <strong>{t.unlockedTitle}</strong>
              <span>
                {t.unlockedBody}
              </span>
            </span>
          </div>
        </div>

        <div className={styles.phoneStage}>
          <DialerPhone />
        </div>
      </div>

      <PageMessages namespaces={["devices"]}>
        <DeviceChecker />
      </PageMessages>

      <div className={page.after}>
        <CtaBanner title={t.readyTitle} body={t.readyBody}>
          <Link href={backToPlan ?? ROUTES.destinations} className={CtaBanner.primary}>
            {backToPlan ? t.backToPlan : t.browse}
          </Link>
        </CtaBanner>
      </div>
    </div>
  );
}
