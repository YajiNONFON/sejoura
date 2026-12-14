import { describe, expect, it } from "vitest";
import { ACTIONS, ALL_SESSION_ROLES, can, authorize, type Action, type Session } from "../../index";
import { adminSession, auditRows, makeMember, makeOrg, makePlatformAdmin, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";

describe("CA-M1-2 matrice rôle × action sur le service réel", () => {
  it("chaque cellule : autorisé ou 403, et chaque refus est journalisé", async () => {
    const org = await makeOrg();
    const sessions: Record<string, Session> = {
      DIRECTOR: memberSession(await makeMember(org.id, "DIRECTOR"), org.name),
      RECEPTION: memberSession(await makeMember(org.id, "RECEPTION"), org.name),
      HOUSEKEEPING: memberSession(await makeMember(org.id, "HOUSEKEEPING"), org.name),
      PLATFORM_ADMIN: adminSession(await makePlatformAdmin()),
    };
    for (const action of ACTIONS as Action[]) {
      for (const role of ALL_SESSION_ROLES) {
        const result = await statusOf(authorize(sessions[role]!, action));
        expect(result, `${role} / ${action}`).toBe(can(role, action) ? "ok" : 403);
      }
    }
    const denied = await auditRows("organization_id = $1 AND action = 'security.access_denied' AND outcome = 'DENIED'", [org.id]);
    const expectedDenied = ACTIONS.reduce((n, a) => n + (["DIRECTOR", "RECEPTION", "HOUSEKEEPING"] as const).filter((r) => !can(r, a)).length, 0);
    expect(denied.length).toBe(expectedDenied);
    expect(denied.every((r) => r.actor_kind === "MEMBER" && r.actor_role)).toBe(true);
  });
});
