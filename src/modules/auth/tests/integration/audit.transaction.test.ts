import { describe, expect, it } from "vitest";
import { getDb } from "@/shared/db";
import { accountRepository } from "../../repositories/account.repository";
import { recordAudit } from "../../services/audit.service";
import { addMember, updateOwnName } from "../../index";
import { admin, auditRows, makeMember, makeOrg, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";

describe("CA-M1-7 l'acte et sa trace réussissent ou échouent ensemble", () => {
  it("rollback : ni le changement ni la ligne d'audit n'existent", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "DIRECTOR", "Nom d'origine");
    const session = memberSession(m);
    await expect(
      getDb().$transaction(async (tx) => {
        await accountRepository.updateName(tx, m.userId, "Nom modifié");
        await recordAudit(tx, { action: "account.update_name", session });
        throw new Error("échec simulé après l'audit");
      }),
    ).rejects.toThrow("échec simulé");
    const acc = await admin((c) => c.query("SELECT full_name FROM user_account WHERE user_id = $1", [m.userId]));
    expect(acc.rows[0].full_name).toBe("Nom d'origine");
    expect(await auditRows("actor_user_id = $1 AND action = 'account.update_name'", [m.userId])).toHaveLength(0);
  });

  it("succès : le changement et la ligne d'audit existent", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "DIRECTOR");
    await updateOwnName(memberSession(m), { fullName: "Nouveau nom" });
    const acc = await admin((c) => c.query("SELECT full_name FROM user_account WHERE user_id = $1", [m.userId]));
    expect(acc.rows[0].full_name).toBe("Nouveau nom");
    expect(await auditRows("actor_user_id = $1 AND action = 'account.update_name' AND outcome = 'SUCCESS'", [m.userId])).toHaveLength(1);
  });

  it("un acte refusé (doublon) n'écrit aucune ligne de succès", async () => {
    const org = await makeOrg();
    const dir = await makeMember(org.id, "DIRECTOR");
    const rec = await makeMember(org.id, "RECEPTION");
    const s = await statusOf(addMember(memberSession(dir), { email: rec.email, fullName: "Déjà là", role: "RECEPTION" }));
    expect(s).toBe(409);
    expect(await auditRows("organization_id = $1 AND action = 'member.add'", [org.id])).toHaveLength(0);
  });
});
