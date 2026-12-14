import type { Db } from "@/shared/db";
import type { Role } from "../types";

export const membershipRepository = {
  /** Appartenances actives d'un compte, la plus ancienne d'abord. */
  findActiveByUserId: (db: Db, userId: string) =>
    db.membership.findMany({
      where: { userId, status: "ACTIVE" },
      include: { organization: true },
      orderBy: { createdAt: "asc" },
    }),
  /** Toujours filtré par établissement : un identifiant d'un autre hôtel est introuvable. */
  findInOrganization: (db: Db, organizationId: string, id: string) =>
    db.membership.findFirst({ where: { id, organizationId }, include: { account: true } }),
  listByOrganization: (db: Db, organizationId: string) =>
    db.membership.findMany({
      where: { organizationId },
      include: { account: true },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    }),
  findByOrganizationAndUser: (db: Db, organizationId: string, userId: string) =>
    db.membership.findUnique({ where: { organizationId_userId: { organizationId, userId } } }),
  create: (db: Db, data: { organizationId: string; userId: string; role: Role }) => db.membership.create({ data }),
  setRole: (db: Db, id: string, role: Role, at: Date) => db.membership.update({ where: { id }, data: { role, updatedAt: at } }),
  revoke: (db: Db, id: string, at: Date) =>
    db.membership.update({ where: { id }, data: { status: "REVOKED", revokedAt: at, updatedAt: at } }),
  reactivate: (db: Db, id: string, role: Role, at: Date) =>
    db.membership.update({ where: { id }, data: { status: "ACTIVE", revokedAt: null, role, updatedAt: at } }),
  /** Directeurs actifs de l'établissement, verrouillés : deux retraits simultanés ne peuvent pas vider l'équipe. */
  async lockActiveDirectors(db: Db, organizationId: string): Promise<number> {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM membership
      WHERE organization_id = ${organizationId}::uuid AND role = 'DIRECTOR' AND status = 'ACTIVE' FOR UPDATE`;
    return rows.length;
  },
};
