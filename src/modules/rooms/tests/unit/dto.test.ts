import { describe, expect, it } from "vitest";
import { isAppError } from "@/shared/errors";
import { changeRateDto, changeStateDto, createRoomDto, roomFilterDto, updateRoomDto } from "../../dto";
import { parseInput } from "../../services/parse";

const status = (fn: () => unknown) => { try { fn(); return "ok"; } catch (e) { return isAppError(e) ? e.status : "autre"; } };
const id = "6f1c1f0e-86b9-4f4d-9a8a-0d6a6b5b3c11";

describe("DTO des chambres (SEC-05 : entrées strictes)", () => {
  it("création valide avec conversion des nombres venant d'un formulaire", () => {
    expect(parseInput(createRoomDto, { number: " 101 ", type: "CONFORT", floor: "1", rate: "35000" })).toEqual({ number: "101", type: "CONFORT", floor: 1, rate: 35000 });
  });
  it("champ inconnu (organizationId, state, id) : 400", () => {
    expect(status(() => parseInput(createRoomDto, { number: "1", type: "SUITE", floor: 1, rate: 5000, organizationId: id }))).toBe(400);
    expect(status(() => parseInput(createRoomDto, { number: "1", type: "SUITE", floor: 1, rate: 5000, state: "LIBRE" }))).toBe(400);
  });
  it("valeurs hors limites : 400", () => {
    for (const bad of [{ number: "", type: "SUITE", floor: 1, rate: 5000 }, { number: "1", type: "HOTEL", floor: 1, rate: 5000 }, { number: "1", type: "SUITE", floor: -1, rate: 5000 }, { number: "1", type: "SUITE", floor: 31, rate: 5000 }, { number: "1", type: "SUITE", floor: 1, rate: 0 }, { number: "1", type: "SUITE", floor: 1, rate: 99 }, { number: "1", type: "SUITE", floor: 1, rate: 1.5 }, { number: "1", type: "SUITE", floor: 1, rate: "abc" }]) {
      expect(status(() => parseInput(createRoomDto, bad)), JSON.stringify(bad)).toBe(400);
    }
  });
  it("modification : au moins un champ ; identifiant valide", () => {
    expect(status(() => parseInput(updateRoomDto, { roomId: id }))).toBe(400);
    expect(status(() => parseInput(updateRoomDto, { roomId: "x", floor: 1 }))).toBe(400);
    expect(status(() => parseInput(updateRoomDto, { roomId: id, floor: 2 }))).toBe("ok");
  });
  it("tarif et état : états inconnus refusés", () => {
    expect(status(() => parseInput(changeRateDto, { roomId: id, rate: "40000" }))).toBe("ok");
    expect(status(() => parseInput(changeStateDto, { roomId: id, state: "CASSEE" }))).toBe(400);
    expect(status(() => parseInput(changeStateDto, { roomId: id, state: "MAINTENANCE", organizationId: id }))).toBe(400);
  });
  it("filtres : champs inconnus refusés, tous optionnels", () => {
    expect(status(() => parseInput(roomFilterDto, {}))).toBe("ok");
    expect(status(() => parseInput(roomFilterDto, { type: "SUITE", extra: 1 }))).toBe(400);
  });
});
