import type { RoomState, RoomType, RoomView } from "../types";

export const ROOM_TYPES: readonly RoomType[] = ["STANDARD", "CONFORT", "SUITE"];
export const ROOM_STATES: readonly RoomState[] = ["LIBRE", "OCCUPEE", "A_NETTOYER", "MAINTENANCE"];

export const TYPE_LABELS: Record<RoomType, string> = { STANDARD: "Standard", CONFORT: "Confort", SUITE: "Suite" };
export const STATE_LABELS: Record<RoomState, string> = {
  LIBRE: "Libre",
  OCCUPEE: "Occupée",
  A_NETTOYER: "À nettoyer",
  MAINTENANCE: "Maintenance",
};

/** Une chambre en maintenance n'est pas réservable (règle métier de la fiche). */
export function isBookable(state: RoomState): boolean {
  return state !== "MAINTENANCE";
}

export const ROOM_NUMBER_PATTERN = /^[A-Za-z0-9-]{1,10}$/;
export const MAX_FLOOR = 30;
export const MIN_RATE = 100;
export const MAX_RATE = 10_000_000;

/** Étages dans l'ordre croissant, chambres triées par numéro à l'intérieur de chaque étage. */
export function groupByFloor(rooms: readonly RoomView[]): Array<{ floor: number; rooms: RoomView[] }> {
  const byFloor = new Map<number, RoomView[]>();
  for (const r of rooms) byFloor.set(r.floor, [...(byFloor.get(r.floor) ?? []), r]);
  return [...byFloor.entries()]
    .sort(([a], [b]) => a - b)
    .map(([floor, list]) => ({ floor, rooms: [...list].sort((x, y) => x.number.localeCompare(y.number, "fr", { numeric: true })) }));
}
