import { Link } from "@/lib/i18n/navigation";
import { Bell, CreditCard, Layers, ShieldCheck, User } from "@/components/ui/icons";
import styles from "@/styles/settings/settings.module.css";

const sections = [
  { id: "account", label: "Account", icon: User, href: "/account/settings/" },
  { id: "security", label: "Security", icon: ShieldCheck, href: "/account/settings/?section=security" },
  { id: "plans", label: "Plans & Usage", icon: Layers, href: "/account/esims/?all=1#esim-list-title" },
  { id: "payments", label: "Payment Methods", icon: CreditCard, href: "/account/settings/?section=payments" },
  { id: "notifications", label: "Notifications", icon: Bell, href: "/account/settings/?section=notifications" },
  { id: "preferences", label: "Preferences", icon: Sliders, href: "/account/settings/?section=preferences" },
];

export function SettingsNav({ active }: { active: string }) {
  return (
    <nav className={styles.nav} aria-label="Settings sections">
      <ul>
        {sections.map(({ id, label, icon: Icon, href }) => (
          <li key={id}>
            <Link href={href} scroll={id === "plans"} className={styles.navLink} aria-current={active === id ? "page" : undefined}>
              <Icon width={26} height={26} aria-hidden="true" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Sliders(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" {...props}>
      <path d="M2 7h3m6 0h11M2 17h11m6 0h3" />
      <circle cx="8" cy="7" r="3" /><circle cx="16" cy="17" r="3" />
    </svg>
  );
}
