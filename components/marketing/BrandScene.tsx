import Image from "next/image";
import styles from "@/styles/marketing/brand-scene.module.css";
/** A window onto the next adventure, shared by the account welcome panel. */
export function BrandScene() {
  return (
    <div className={styles.scene}>
      <Image
        src="/images/flight.jpg"
        alt=""
        fill
        sizes="(max-width: 900px) 100vw, 45vw"
        className={styles.photo}
      />
    </div>
  );
}
