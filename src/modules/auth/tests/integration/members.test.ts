import { describe, expect, it } from "vitest";
import { addMember, changeMemberRole, listMembers, resolveSession, revokeMember } from "../../index";
import { admin, auditRows, makeMember, makeOrg, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";
import { provider } from "#tests/setup/integration";

async function team() {
  const org = await makeOrg("Hôtel équipe");
  const dir = await makeMember(org.id, "DIRECTOR", "Directrice");
  const rec = await makeMember(org.id, "RECEPTION", "Réceptionniste");
  const men = await makeMember(org.id, "HOUSEKEEPING", "Agent ménage");
  return { org, dir, rec, men, sDir: memberSession(dir, org.name), sRec: memberSession(rec, org.name), sMen: memberSession(men, org.name) };
}
const role = async (id: string) => (await admin((c) => c.query("SELECT role, status FROM membership WHERE id = $1", [id]))).rows[0];

describe("gestion de l'équipe par le Directeur", () => {
  it("liste : seulement son hôtel, e-mails masqués", async () => {
    const t = await team();
    await makeMember((await makeOrg("Autre hôtel")).id, "RECEPTION", "Étranger");
    const list = await listMembers(t.sDir);
    expect(list).toHaveLength(3);
    expect(list.map((m) => m.fullName).sort()).toEqual(["Agent ménage", "Directrice", "Réceptionniste"]);
    expect(list.every((m) => m.email.includes("•"))).toBe(true);
  });

  it("ajout d'un nouveau membre : invitation, compte, appartenance et audit ; l'établissement vient de la session", async () => {
    const t = await team();
    const out = await addMember(t.sDir, { email: "Nouvelle@Sejoura.Test", fullName: "Nouvelle Recrue", role: "RECEPTION" });
    expect(provider.created).toEqual(["nouvelle@sejoura.test"]);
    expect(out.temporaryPassword).toMatch(/^[A-Za-z0-9_-]{16}$/);
    // Le mot de passe provisoire n'est ni journalisé ni stocké ailleurs que dans le fournisseur d'authentification.
    const leak = await admin((c) => c.query("SELECT count(*)::int AS n FROM audit_log WHERE audit_log::text LIKE $1", [`%${out.temporaryPassword}%`]));
    expect(leak.rows[0].n).toBe(0);
    expect(provider.users.get("nouvelle@sejoura.test")?.password).toBe(out.temporaryPassword);
    const m = await admin((c) => c.query("SELECT m.role, m.status, m.organization_id, a.full_name, a.email FROM membership m JOIN user_account a USING (user_id) WHERE m.id = $1", [out.membershipId]));
    expect(m.rows[0]).toMatchObject({ role: "RECEPTION", status: "ACTIVE", organization_id: t.org.id, full_name: "Nouvelle Recrue", email: "nouvelle@sejoura.test" });
    expect(await auditRows("action = 'member.add' AND entity_id = $1 AND outcome = 'SUCCESS'", [out.membershipId])).toHaveLength(1);
  });

  it("un membre retiré peut être ajouté de nouveau (réactivation)", async () => {
    const t = await team();
    await revokeMember(t.sDir, { membershipId: t.rec.membershipId });
    const again = await addMember(t.sDir, { email: t.rec.email, fullName: "Réceptionniste", role: "HOUSEKEEPING" });
    expect(again.temporaryPassword).toBeNull();
    expect(await role(t.rec.membershipId)).toEqual({ role: "HOUSEKEEPING", status: "ACTIVE" });
  });

  it("retrait : le membre est refusé dès la requête suivante, et l'acte est journalisé", async () => {
    const t = await team();
    expect((await resolveSession({ userId: t.rec.userId, email: t.rec.email })).kind).toBe("MEMBER");
    await revokeMember(t.sDir, { membershipId: t.rec.membershipId });
    expect(await statusOf(resolveSession({ userId: t.rec.userId, email: t.rec.email }))).toBe(403);
    expect(await auditRows("action = 'member.revoke' AND entity_id = $1", [t.rec.membershipId])).toHaveLength(1);
  });

  it("changement de rôle journalisé avec l'ancien et le nouveau rôle", async () => {
    const t = await team();
    await changeMemberRole(t.sDir, { membershipId: t.rec.membershipId, role: "HOUSEKEEPING" });
    const rows = await auditRows("action = 'member.change_role' AND entity_id = $1", [t.rec.membershipId]);
    expect(rows[0].metadata).toEqual({ from: "RECEPTION", to: "HOUSEKEEPING" });
  });
});

describe("CA-M1-4 pas d'auto-attribution de rôle", () => {
  it("la Réception ne peut pas se promouvoir : 403, rôle inchangé", async () => {
    const t = await team();
    expect(await statusOf(changeMemberRole(t.sRec, { membershipId: t.rec.membershipId, role: "DIRECTOR" }))).toBe(403);
    expect((await role(t.rec.membershipId)).role).toBe("RECEPTION");
  });
  it("le Directeur ne peut pas modifier son propre rôle ni se retirer : 409", async () => {
    const t = await team();
    expect(await statusOf(changeMemberRole(t.sDir, { membershipId: t.dir.membershipId, role: "RECEPTION" }))).toBe(409);
    expect(await statusOf(revokeMember(t.sDir, { membershipId: t.dir.membershipId }))).toBe(409);
    expect((await role(t.dir.membershipId)).role).toBe("DIRECTOR");
  });
  it("Réception et Ménage ne peuvent ni lister, ni ajouter, ni retirer : 403", async () => {
    const t = await team();
    for (const s of [t.sRec, t.sMen]) {
      expect(await statusOf(listMembers(s))).toBe(403);
      expect(await statusOf(addMember(s, { email: "x@sejoura.test", fullName: "X", role: "DIRECTOR" }))).toBe(403);
      expect(await statusOf(revokeMember(s, { membershipId: t.dir.membershipId }))).toBe(403);
    }
    expect((await role(t.dir.membershipId)).status).toBe("ACTIVE");
  });
});

describe("CA-M1-5 le dernier Directeur reste", () => {
  it("deux Directeurs se retirent en même temps : un seul retrait aboutit", async () => {
    const t = await team();
    const second = await makeMember(t.org.id, "DIRECTOR", "Second directeur");
    const sSecond = memberSession(second, t.org.name);
    const results = await Promise.allSettled([
      revokeMember(t.sDir, { membershipId: second.membershipId }),
      revokeMember(sSecond, { membershipId: t.dir.membershipId }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const n = await admin((c) => c.query("SELECT count(*)::int AS n FROM membership WHERE organization_id = $1 AND role = 'DIRECTOR' AND status = 'ACTIVE'", [t.org.id]));
    expect(n.rows[0].n).toBe(1);
  });
  it("rétrograder l'autre Directeur est possible tant qu'il en reste un", async () => {
    const t = await team();
    const second = await makeMember(t.org.id, "DIRECTOR");
    expect(await statusOf(changeMemberRole(t.sDir, { membershipId: second.membershipId, role: "RECEPTION" }))).toBe("ok");
  });
});

describe("SEC-05 champs injectés", () => {
  it("organizationId, role ou userId en trop : 400, rien n'est modifié", async () => {
    const t = await team();
    const other = await makeOrg("Autre");
    expect(await statusOf(addMember(t.sDir, { email: "z@sejoura.test", fullName: "Z", role: "RECEPTION", organizationId: other.id }))).toBe(400);
    expect(await statusOf(changeMemberRole(t.sDir, { membershipId: t.rec.membershipId, role: "DIRECTOR", userId: t.dir.userId }))).toBe(400);
    expect(provider.created).toEqual([]);
    expect((await role(t.rec.membershipId)).role).toBe("RECEPTION");
  });
});
