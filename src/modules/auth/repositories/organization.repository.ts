import type { Db } from "@/shared/db";

export const organizationRepository = {
  findById: (db: Db, id: string) => db.organization.findUnique({ where: { id } }),
  rename: (db: Db, id: string, name: string, at: Date) => db.organization.update({ where: { id }, data: { name, updatedAt: at } }),
  setStatus: (db: Db, id: string, status: "ACTIVE" | "SUSPENDED", reason: string | null, at: Date) =>
    db.organization.update({
      where: { id },
      data: { status, suspendedReason: status === "SUSPENDED" ? reason : null, suspendedAt: status === "SUSPENDED" ? at : null, updatedAt: at },
    }),
};
