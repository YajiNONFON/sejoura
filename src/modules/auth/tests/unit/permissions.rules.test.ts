import { describe, expect, it } from "vitest";
import { ACTIONS, ALL_SESSION_ROLES, can, type Action } from "../../domain/permissions";

// Attendu, écrit à la main depuis docs/permissions.md : si la matrice du code dérive, ce test échoue.
const D = "DIRECTOR", R = "RECEPTION", M = "HOUSEKEEPING", A = "PLATFORM_ADMIN";
const EXPECTED: Record<Action, string[]> = {
  "members.list": [D],
  "members.add": [D],
  "members.changeRole": [D],
  "members.revoke": [D],
  "audit.readOrganization": [D],
  "organization.rename": [D],
  "account.updateOwn": [D, R, M, A],
  "account.changePassword": [D, R, M, A],
  "rooms.list": [D, R, M],
  "rooms.viewRate": [D, R],
  "rooms.availability": [D, R],
  "rooms.create": [D],
  "rooms.update": [D],
  "rooms.changeRate": [D],
  "rooms.changeState": [D, M],
  "platform.organization.suspend": [A],
  "platform.organization.reactivate": [A],
  "platform.account.suspend": [A],
  "platform.account.reactivate": [A],
  "platform.audit.read": [A],
  "platform.audit.verify": [A],
};

describe("CA-M1-2 matrice rôle × action (unitaire)", () => {
  it("toutes les actions de la matrice documentée existent, et aucune autre", () => {
    expect([...ACTIONS].sort()).toEqual(Object.keys(EXPECTED).sort());
  });
  for (const action of Object.keys(EXPECTED) as Action[]) {
    for (const role of ALL_SESSION_ROLES) {
      const allowed = EXPECTED[action].includes(role);
      it(`${role} ${allowed ? "peut" : "ne peut pas"} ${action}`, () => {
        expect(can(role, action)).toBe(allowed);
      });
    }
  }
  it("le Directeur d'hôtel n'a aucune permission de plateforme", () => {
    expect(ACTIONS.filter((a) => a.startsWith("platform.")).some((a) => can("DIRECTOR", a))).toBe(false);
  });
  it("l'administrateur de plateforme n'a aucune permission d'hôtel", () => {
    const hotel = ACTIONS.filter((a) => !a.startsWith("platform.") && !a.startsWith("account."));
    expect(hotel.some((a) => can("PLATFORM_ADMIN", a))).toBe(false);
  });
});
