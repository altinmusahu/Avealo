import Link from "next/link";
import { DeviceChecker } from "@/components/devices/DeviceChecker";
import { DialerPhone } from "@/components/devices/DialerPhone";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Lock } from "@/components/ui/icons";
import { ROUTES } from "@/lib/routes";
import { pageMetadata } from "@/lib/seo";
import styles from "@/styles/devices/devices.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const metadata = pageMetadata("devices");

export default function CompatibleDevicesPage() {
  return (
    <div className={`container ${page.page} ${styles.narrow}`}>
      <div className={styles.hero}>
        <div>
          <Breadcrumb
            items={[
              { label: "Home", href: ROUTES.home },
              { label: "Compatible devices", href: ROUTES.devices },
            ]}
          />
          <p className="eyebrow">Compatible devices</p>
          <h1 className={`display ${styles.title}`}>
            Is your phone
            <br />
            <span className="accent">eSIM-ready?</span>
          </h1>
          <p className={styles.lede}>
            The 5-second check: open your phone’s dialler and type <strong>*#06#</strong>. If you see an{" "}
            <strong>EID</strong> number, your phone supports eSIM.
          </p>

          <div className={styles.unlocked}>
            <span className={styles.unlockedIcon} aria-hidden="true">
              <Lock />
            </span>
            <span>
              <strong>It must be carrier-unlocked</strong>
              <span>
                Phones bought on contract may be locked to one network. Ask your carrier to unlock it before you
                travel.
              </span>
            </span>
          </div>
        </div>

        <div className={styles.phoneStage}>
          <DialerPhone />
        </div>
      </div>

      <DeviceChecker />

      <div className={page.after}>
        <CtaBanner title="Your phone is ready?" body="Pick your destination and be online before you land.">
          <Link href={ROUTES.destinations} className={CtaBanner.primary}>
            Browse destinations
          </Link>
        </CtaBanner>
      </div>
    </div>
  );
}
