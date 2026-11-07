import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { initials } from "@/lib/format";
import { adminDashboardService } from "@/server/container";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/admin/shell.module.css";

/**
 * Sidebar shell. The guard here only protects the shell's own data (the
 * badge counts); each page still calls `requireAdminPage()` itself, because
 * layouts and pages render in parallel.
 */
export default async function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdminPage();
  const counts = await adminDashboardService.getNavCounts();

  return (
    <div className={styles.shell}>
      <AdminSidebar
        name={admin.name ?? admin.email}
        initials={initials(admin.name, admin.email)}
        counts={counts}
      />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
