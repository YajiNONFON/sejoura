import { describe, expect, it } from "vitest";
import { requireSession, resolveSession, changeMemberRole } from "../../index";
import { admin, makeAccount, makeMember, makeOrg, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";
import { provider } from "#tests/setup/integration";

describe("SEC-01 sans session valide", () => {
  it("requireSession : 401 quand aucun utilisateur n'est authentifié", async () => {
    provider.as(null);
    expect(await statusOf(requireSession())).toBe(401);
  });
});

describe("CA-M1-3 / SEC-06 accès relu en base à chaque requête", () => {
  it("un membre actif obtient sa session avec le rôle de la base", async () => {
    const org = await makeOrg("Hôtel A");
    const m = await makeMember(org.id, "RECEPTION");
    provider.as({ userId: m.userId, email: m.email });
    const s = await requireSession();
    expect(s).toMatchObject({ kind: "MEMBER", role: "RECEPTION", organizationId: org.id, organizationName: "Hôtel A" });
  });

  it("rôle retiré : refusé dès la requête suivante", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "RECEPTION");
    provider.as({ userId: m.userId, email: m.email });
    expect((await requireSession()).kind).toBe("MEMBER");
    await admin((c) => c.query("UPDATE membership SET status = 'REVOKED', revoked_at = now() WHERE id = $1", [m.membershipId]));
    expect(await statusOf(requireSession())).toBe(403);
  });

  it("le rôle n'est jamais mis en cache : un changement de rôle est visible tout de suite", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "DIRECTOR");
    provider.as({ userId: m.userId, email: m.email });
    expect(await requireSession()).toMatchObject({ role: "DIRECTOR" });
    await admin((c) => c.query("UPDATE membership SET role = 'HOUSEKEEPING' WHERE id = $1", [m.membershipId]));
    expect(await requireSession()).toMatchObject({ role: "HOUSEKEEPING" });
  });

  it("compte authentifié mais inconnu de Séjoura : 403 et événement de sécurité", async () => {
    const acc = await makeAccount();
    await admin((c) => c.query("DELETE FROM user_account WHERE user_id = $1", [acc.userId]));
    provider.as({ userId: acc.userId, email: acc.email });
    expect(await statusOf(requireSession())).toBe(403);
    const rows = await admin((c) => c.query("SELECT * FROM audit_log WHERE actor_user_id = $1 AND action = 'security.access_denied'", [acc.userId]));
    expect(rows.rowCount).toBe(1);
  });

  it("un utilisateur sans appartenance est refusé", async () => {
    const acc = await makeAccount();
    provider.as({ userId: acc.userId, email: acc.email });
    expect(await statusOf(requireSession())).toBe(403);
  });
});

describe("SEC-03 / SM-3 objet d'un autre établissement", () => {
  it("le Directeur de A ne peut pas modifier un membre de B : 404, base inchangée", async () => {
    const a = await makeOrg("A");
    const b = await makeOrg("B");
    const dirA = await makeMember(a.id, "DIRECTOR");
    const recB = await makeMember(b.id, "RECEPTION");
    const status = await statusOf(changeMemberRole(memberSession(dirA, "A"), { membershipId: recB.membershipId, role: "DIRECTOR" }));
    expect(status).toBe(404);
    const row = await admin((c) => c.query("SELECT role FROM membership WHERE id = $1", [recB.membershipId]));
    expect(row.rows[0].role).toBe("RECEPTION");
  });
});

void resolveSession;
