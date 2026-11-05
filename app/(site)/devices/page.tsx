import type { Metadata } from "next";
import Link from "next/link";
import { DeviceChecker } from "@/components/devices/DeviceChecker";
import { DialerPhone } from "@/components/devices/DialerPhone";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { Lock } from "@/components/ui/icons";
import styles from "@/styles/devices/devices.module.css";
import page from "@/styles/layout/inner-page.module.css";

export const metadata: Metadata = {
  title: "Compatible devices · Avealo",
  description: "Check whether your phone supports eSIM in five seconds, and see the full list of compatible models.",
  alternates: { canonical: "/devices" },
  robots: {
    index: false,
    follow: true,
  },
};

export default function DevicesPage() {
  return (
    <div className={`container ${page.page} ${styles.narrow}`}>
      <div className={styles.hero}>
        <div>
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
          <Link href="/plans" className={CtaBanner.primary}>
            Browse plans
          </Link>
        </CtaBanner>
      </div>
    </div>
  );
}
