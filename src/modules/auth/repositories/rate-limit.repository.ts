import type { Db } from "@/shared/db";

export const rateLimitRepository = {
  /** Incrémente le compteur de la fenêtre courante (atomique) et renvoie sa valeur. */
  async hit(db: Db, key: string, windowSeconds: number): Promise<number> {
    const rows = await db.$queryRaw<{ count: number }[]>`
      INSERT INTO rate_limit_counter (key, window_start, count)
      VALUES (${key}, to_timestamp(floor(extract(epoch FROM now()) / ${windowSeconds}) * ${windowSeconds}), 1)
      ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limit_counter.count + 1
      RETURNING count`;
    return Number(rows[0]?.count ?? 1);
  },
};
