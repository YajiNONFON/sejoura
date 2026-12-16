import { describe, expect, it } from "vitest";
import { checkTransition, manualActionsFor, ALL_TRANSITIONS, type TransitionOrigin } from "../../domain/transitions";
import { ROOM_STATES } from "../../domain/rooms";
import type { RoomState } from "../../types";

type Role = "DIRECTOR" | "RECEPTION" | "HOUSEKEEPING";
const ROLES: Role[] = ["DIRECTOR", "RECEPTION", "HOUSEKEEPING"];

// Écrit à la main depuis docs/permissions.md : toute dérive du code fait échouer ce test.
const EXPECTED_MANUAL: Array<[RoomState, RoomState, Role[]]> = [
  ["LIBRE", "A_NETTOYER", ["DIRECTOR", "HOUSEKEEPING"]],
  ["LIBRE", "MAINTENANCE", ["DIRECTOR"]],
  ["A_NETTOYER", "LIBRE", ["DIRECTOR", "HOUSEKEEPING"]],
  ["A_NETTOYER", "MAINTENANCE", ["DIRECTOR"]],
  ["MAINTENANCE", "LIBRE", ["DIRECTOR"]],
];
const EXPECTED_STAY: Array<[RoomState, RoomState]> = [["LIBRE", "OCCUPEE"], ["OCCUPEE", "A_NETTOYER"]];

describe("CA-M2-4 transitions d'état : toutes les paires, valides et refusées", () => {
  for (const from of ROOM_STATES) {
    for (const to of ROOM_STATES) {
      for (const origin of ["manual", "stay"] as TransitionOrigin[]) {
        const roles: Array<Role | undefined> = origin === "manual" ? ROLES : [undefined];
        for (const role of roles) {
          const manual = EXPECTED_MANUAL.find(([f, t]) => f === from && t === to);
          const stay = EXPECTED_STAY.find(([f, t]) => f === from && t === to);
          const expected =
            origin === "manual" && manual ? (manual[2].includes(role as Role) ? "ok" : "FORBIDDEN")
            : origin === "stay" && stay ? "ok"
            : "INVALID";
          it(`${origin}${role ? ` ${role}` : ""} : ${from} → ${to} = ${expected}`, () => {
            const v = checkTransition(from, to, origin, role);
            expect(v.ok ? "ok" : v.reason).toBe(expected);
          });
        }
      }
    }
  }
  it("une chambre occupée ne peut pas passer en maintenance, même par le Directeur", () => {
    expect(checkTransition("OCCUPEE", "MAINTENANCE", "manual", "DIRECTOR")).toEqual({ ok: false, reason: "INVALID" });
  });
  it("l'occupation ne se fixe jamais à la main", () => {
    for (const role of ROLES) expect(checkTransition("LIBRE", "OCCUPEE", "manual", role)).toEqual({ ok: false, reason: "INVALID" });
  });
  it("la Réception n'a aucune transition manuelle", () => {
    for (const s of ROOM_STATES) expect(manualActionsFor(s, "RECEPTION")).toEqual([]);
  });
  it("le Ménage ne propose jamais la maintenance", () => {
    for (const s of ROOM_STATES) expect(manualActionsFor(s, "HOUSEKEEPING").some((a) => a.to === "MAINTENANCE")).toBe(false);
  });
  it("le tableau des transitions contient exactement les 7 transitions documentées", () => {
    expect(ALL_TRANSITIONS).toHaveLength(EXPECTED_MANUAL.length + EXPECTED_STAY.length);
  });
});
