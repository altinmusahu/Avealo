import Link from "next/link";
import { CtaBanner } from "@/components/marketing/CtaBanner";
import { ROUTES } from "@/lib/routes";

/** "Check my phone" on the homepage: the compatibility check before anyone buys. */
export function CheckPhone() {
  return (
    <div className="container" style={{ paddingTop: "clamp(48px, 6vw, 72px)" }}>
      <CtaBanner
        title="Check my phone"
        body="Your phone must support eSIM and be carrier-unlocked. Find your model in under a minute."
      >
        <Link href={ROUTES.devices} className={CtaBanner.primary}>
          Check my phone
        </Link>
      </CtaBanner>
    </div>
  );
}
