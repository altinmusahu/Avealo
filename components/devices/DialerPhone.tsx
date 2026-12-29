import { Check } from "@/components/ui/icons";
import { getMessages } from "@/lib/i18n/server";
import styles from "@/styles/devices/dialer-phone.module.css";

const KEYS = ["1", "2", "3", "4", "5", "6", "*", "0", "#"];

/** Illustration of the *#06# check: a dialer showing an EID. */
export async function DialerPhone() {
  const t = (await getMessages()).devices;
  return (
    <div className={styles.phone} dir="ltr" aria-hidden="true">
      <div className={styles.screen}>
        <span className={styles.island} />
        <p className={styles.typed}>
          *#06#<span className={styles.caret} />
        </p>

        <div className={styles.eid}>
          <small>EID</small>
          <code>
            8904 9032 0000 0000 773
            <br />1 2205 4812 6601
          </code>
          <span className={styles.supported}>
            <Check />
            {t.supported}
          </span>
        </div>

        <div className={styles.keypad}>
          {KEYS.map((key) => (
            <span key={key}>{key}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
