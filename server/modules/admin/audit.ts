import "server-only";
import type { DbClient } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import type { PublicUser } from "@/server/modules/users/user.types";

export type AuditTarget = { type: "fulfilment" | "esim" | "order" | "plan" | "settings" | "supplier-refund" | "catalogue"; id: string };

/** Records who did what. Written before the action runs, so an attempt that failed is on record too. */
export async function audit(
  db: DbClient,
  admin: Pick<PublicUser, "id" | "email">,
  action: string,
  target: AuditTarget,
  details?: Prisma.InputJsonValue,
) {
  await db.auditLog.create({
    data: { adminId: admin.id, adminEmail: admin.email, action, targetType: target.type, targetId: target.id, details },
  });
}
