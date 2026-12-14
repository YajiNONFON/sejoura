import type { Db } from "@/shared/db";

export const accountRepository = {
  findByUserId: (db: Db, userId: string) => db.userAccount.findUnique({ where: { userId } }),
  findByEmail: (db: Db, email: string) => db.userAccount.findFirst({ where: { email } }),
  create: (db: Db, data: { userId: string; email: string; fullName: string }) => db.userAccount.create({ data }),
  updateName: (db: Db, userId: string, fullName: string) =>
    db.userAccount.update({ where: { userId }, data: { fullName, updatedAt: new Date() } }),
  touchLastLogin: (db: Db, userId: string, at: Date) =>
    db.userAccount.update({ where: { userId }, data: { lastLoginAt: at } }),
  setStatus: (db: Db, userId: string, status: "ACTIVE" | "SUSPENDED", reason: string | null, at: Date) =>
    db.userAccount.update({
      where: { userId },
      data: { status, suspendedReason: status === "SUSPENDED" ? reason : null, suspendedAt: status === "SUSPENDED" ? at : null, updatedAt: at },
    }),
};
