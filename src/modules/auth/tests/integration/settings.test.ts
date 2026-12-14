import { describe, expect, it } from "vitest";
import { renameOrganization, updateOwnName } from "../../index";
import { admin, auditRows, makeMember, makeOrg, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";

const name = async (userId: string) => (await admin((c) => c.query("SELECT full_name FROM user_account WHERE user_id = $1", [userId]))).rows[0].full_name;
const orgName = async (id: string) => (await admin((c) => c.query("SELECT name FROM organization WHERE id = $1", [id]))).rows[0].name;

describe("CA-M1-10 paramètres du compte", () => {
  it("chaque rôle modifie son propre nom, et seulement le sien", async () => {
    const org = await makeOrg();
    const rec = await makeMember(org.id, "RECEPTION", "Ancien nom");
    const men = await makeMember(org.id, "HOUSEKEEPING", "Nom ménage");
    expect(await statusOf(updateOwnName(memberSession(rec), { fullName: "Nouveau nom" }))).toBe("ok");
    expect(await name(rec.userId)).toBe("Nouveau nom");
    expect(await name(men.userId)).toBe("Nom ménage");
    expect(await auditRows("actor_user_id = $1 AND action = 'account.update_name'", [rec.userId])).toHaveLength(1);
  });
  it("SEC-04/05 : userId, role ou organizationId dans la requête : 400", async () => {
    const org = await makeOrg();
    const rec = await makeMember(org.id, "RECEPTION", "Reste ainsi");
    const victim = await makeMember(org.id, "DIRECTOR", "Victime");
    for (const extra of [{ userId: victim.userId }, { role: "DIRECTOR" }, { organizationId: org.id }]) {
      expect(await statusOf(updateOwnName(memberSession(rec), { fullName: "Pirate", ...extra }))).toBe(400);
    }
    expect(await name(rec.userId)).toBe("Reste ainsi");
    expect(await name(victim.userId)).toBe("Victime");
  });
  it("nom vide ou trop long : 400", async () => {
    const org = await makeOrg();
    const rec = await makeMember(org.id, "RECEPTION");
    expect(await statusOf(updateOwnName(memberSession(rec), { fullName: "  " }))).toBe(400);
    expect(await statusOf(updateOwnName(memberSession(rec), { fullName: "x".repeat(121) }))).toBe(400);
  });
});

describe("nom de l'hôtel : Directeur seulement, audité", () => {
  it("le Directeur renomme son hôtel ; Réception et Ménage : 403 ; l'autre hôtel est intact", async () => {
    const a = await makeOrg("Hôtel A");
    const b = await makeOrg("Hôtel B");
    const dirA = await makeMember(a.id, "DIRECTOR");
    const recA = await makeMember(a.id, "RECEPTION");
    const menA = await makeMember(a.id, "HOUSEKEEPING");
    expect(await statusOf(renameOrganization(memberSession(recA, "Hôtel A"), { name: "Pirate" }))).toBe(403);
    expect(await statusOf(renameOrganization(memberSession(menA, "Hôtel A"), { name: "Pirate" }))).toBe(403);
    expect(await orgName(a.id)).toBe("Hôtel A");
    expect(await statusOf(renameOrganization(memberSession(dirA, "Hôtel A"), { name: "Résidence Les Alizés" }))).toBe("ok");
    expect(await orgName(a.id)).toBe("Résidence Les Alizés");
    expect(await orgName(b.id)).toBe("Hôtel B");
    expect(await auditRows("organization_id = $1 AND action = 'organization.rename'", [a.id])).toHaveLength(1);
  });
  it("l'identifiant de l'hôtel ne peut pas être fourni par la requête", async () => {
    const a = await makeOrg("Hôtel A");
    const b = await makeOrg("Hôtel B");
    const dirA = await makeMember(a.id, "DIRECTOR");
    expect(await statusOf(renameOrganization(memberSession(dirA, "Hôtel A"), { name: "Volé", id: b.id }))).toBe(400);
    expect(await orgName(b.id)).toBe("Hôtel B");
  });
});
