import type { Db } from "@/shared/db";
import type { RoomState, RoomType } from "../types";

/** Toujours filtré par établissement : l'identifiant d'une chambre d'un autre hôtel est introuvable. */
export const roomRepository = {
  list: (db: Db, organizationId: string, f: { type?: RoomType | undefined; state?: RoomState | undefined; floor?: number | undefined } = {}) =>
    db.room.findMany({
      where: { organizationId, ...(f.type ? { type: f.type } : {}), ...(f.state ? { state: f.state } : {}), ...(f.floor !== undefined ? { floor: f.floor } : {}) },
      orderBy: [{ floor: "asc" }, { number: "asc" }],
    }),
  listBookable: (db: Db, organizationId: string) =>
    db.room.findMany({ where: { organizationId, state: { not: "MAINTENANCE" } }, orderBy: [{ floor: "asc" }, { number: "asc" }] }),
  findById: (db: Db, organizationId: string, id: string) => db.room.findFirst({ where: { id, organizationId } }),
  create: (db: Db, data: { organizationId: string; number: string; type: RoomType; floor: number; rate: number }) => db.room.create({ data }),
  update: (db: Db, id: string, data: { number?: string | undefined; type?: RoomType | undefined; floor?: number | undefined }, at: Date) =>
    db.room.update({
      where: { id },
      data: { ...(data.number !== undefined ? { number: data.number } : {}), ...(data.type ? { type: data.type } : {}), ...(data.floor !== undefined ? { floor: data.floor } : {}), updatedAt: at },
    }),
  setRate: (db: Db, id: string, rate: number, at: Date) => db.room.update({ where: { id }, data: { rate, updatedAt: at } }),
  /** Changement d'état « comparer puis écrire » : réussit seulement si l'état est encore celui qu'on a lu. */
  async transition(db: Db, organizationId: string, id: string, from: RoomState, to: RoomState, at: Date): Promise<boolean> {
    const r = await db.room.updateMany({ where: { id, organizationId, state: from }, data: { state: to, updatedAt: at } });
    return r.count === 1;
  },
  countsByOrganizationAndState: (db: Db) => db.room.groupBy({ by: ["organizationId", "state"], _count: { _all: true } }),
};
