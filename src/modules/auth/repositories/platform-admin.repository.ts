import type { Db } from "@/shared/db";

export const platformAdminRepository = {
  findByUserId: (db: Db, userId: string) => db.platformAdmin.findUnique({ where: { userId } }),
  /**
   * Administrateurs réellement actifs (ligne active ET compte actif). Les comptes sont verrouillés
   * (l'application n'a pas le droit UPDATE sur platform_admin) :
   * deux suspensions simultanées ne peuvent pas retirer le dernier administrateur.
   */
  async countActiveForUpdate(db: Db): Promise<number> {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT pa.id FROM platform_admin pa
      JOIN user_account ua ON ua.user_id = pa.user_id
      WHERE pa.status = 'ACTIVE' AND ua.status = 'ACTIVE'
      ORDER BY ua.user_id
      FOR UPDATE OF ua`;
    return rows.length;
  },
};
