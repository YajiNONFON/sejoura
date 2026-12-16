import { describe, expect, it } from "vitest";
import { groupByFloor, isBookable, ROOM_NUMBER_PATTERN } from "../../domain/rooms";
import type { RoomView } from "../../types";

describe("CA-M2-2 (règle) une chambre en maintenance n'est pas réservable", () => {
  it("seule la maintenance bloque la réservation", () => {
    expect(isBookable("MAINTENANCE")).toBe(false);
    expect(isBookable("LIBRE")).toBe(true);
    expect(isBookable("OCCUPEE")).toBe(true);
    expect(isBookable("A_NETTOYER")).toBe(true);
  });
});

describe("regroupement par étage", () => {
  const r = (number: string, floor: number): RoomView => ({ id: number, number, type: "STANDARD", floor, state: "LIBRE" });
  it("étages croissants, numéros triés naturellement", () => {
    const g = groupByFloor([r("10", 2), r("2", 2), r("101", 1), r("9", 2)]);
    expect(g.map((x) => x.floor)).toEqual([1, 2]);
    expect(g[1]?.rooms.map((x) => x.number)).toEqual(["2", "9", "10"]);
  });
  it("liste vide : aucun étage", () => expect(groupByFloor([])).toEqual([]));
});

describe("numéro de chambre", () => {
  it("accepte lettres, chiffres, tiret ; refuse espaces et symboles", () => {
    for (const ok of ["101", "A-12", "S1"]) expect(ROOM_NUMBER_PATTERN.test(ok)).toBe(true);
    for (const bad of ["", "10 1", "1;DROP", "12345678901", "é1"]) expect(ROOM_NUMBER_PATTERN.test(bad)).toBe(false);
  });
});
