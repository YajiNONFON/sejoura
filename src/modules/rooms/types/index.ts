export type RoomType = "STANDARD" | "CONFORT" | "SUITE";
export type RoomState = "LIBRE" | "OCCUPEE" | "A_NETTOYER" | "MAINTENANCE";

/** Vue d'une chambre. `rate` n'existe que pour les rôles autorisés : le Ménage ne reçoit jamais de montant. */
export interface RoomView {
  id: string;
  number: string;
  type: RoomType;
  floor: number;
  state: RoomState;
  rate?: number;
}

export interface PlatformRoomCounters {
  organizationId: string;
  total: number;
  byState: Record<RoomState, number>;
}
