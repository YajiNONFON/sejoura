import { describe, expect, it } from "vitest";
import {
  addMember, listMembers, listOrganizationAudit, reactivateAccount, reactivateOrganization, renameOrganization,
  requirePlatformAdmin, resolveSession, suspendAccount, suspendOrganization, verifyAuditIntegrity, recordAudit,
} from "../../index";
import { getDb } from "@/shared/db";
import { adminSession, admin, auditRows, makeAccount, makeMember, makeOrg, makePlatformAdmin, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";
import { Client } from "pg";
import { cleanUrl } from "../../../../../scripts/lib/db-admin";
import { appUrl } from "#tests/setup/env";

const REASON = "Impayé constaté sur la facture";
const failure = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e as Error & { code?: string }; } };

async function hotel() {
  const org = await makeOrg("Hôtel plateforme");
  const dir = await makeMember(org.id, "DIRECTOR");
  const rec = await makeMember(org.id, "RECEPTION");
  const men = await makeMember(org.id, "HOUSEKEEPING");
  return { org, dir, rec, men, sessions: [memberSession(dir, org.name), memberSession(rec, org.name), memberSession(men, org.name)] };
}

describe("SEC-A1 les rôles d'hôtel n'accèdent à rien de la plateforme", () => {
  it("suspension, réactivation, vérification du journal : 403, base inchangée, refus journalisé", async () => {
    const h = await hotel();
    const other = await makeAccount("Autre compte");
    for (const s of h.sessions) {
      expect(await statusOf(suspendOrganization(s, { id: h.org.id, reason: REASON })), `suspendOrganization ${s.role}`).toBe(403);
      expect(await statusOf(reactivateOrganization(s, { id: h.org.id, reason: REASON }))).toBe(403);
      expect(await statusOf(suspendAccount(s, { id: other.userId, reason: REASON }))).toBe(403);
      expect(await statusOf(reactivateAccount(s, { id: other.userId, reason: REASON }))).toBe(403);
      expect(await statusOf(verifyAuditIntegrity(s, {}))).toBe(403);
      expect(await statusOf(requirePlatformAdmin(s))).toBe(403);
    }
    const o = await admin((c) => c.query("SELECT status FROM organization WHERE id = $1", [h.org.id]));
    expect(o.rows[0].status).toBe("ACTIVE");
    const a = await admin((c) => c.query("SELECT status FROM user_account WHERE user_id = $1", [other.userId]));
    expect(a.rows[0].status).toBe("ACTIVE");
    const denied = await auditRows("organization_id = $1 AND action = 'security.access_denied' AND outcome = 'DENIED'", [h.org.id]);
    expect(denied.length).toBeGreaterThanOrEqual(3 * 6);
  });
});

describe("SEC-A2 l'administrateur n'a aucun accès aux fonctions d'un hôtel", () => {
  it("équipe, ajout, renommage, journal d'hôtel : 403", async () => {
    const h = await hotel();
    const a = adminSession(await makePlatformAdmin());
    expect(await statusOf(listMembers(a))).toBe(403);
    expect(await statusOf(addMember(a, { email: "x@sejoura.test", fullName: "X", role: "RECEPTION" }))).toBe(403);
    expect(await statusOf(renameOrganization(a, { name: "Nom volé" }))).toBe(403);
    expect(await statusOf(listOrganizationAudit(a, {}))).toBe(403);
    const o = await admin((c) => c.query("SELECT name FROM organization WHERE id = $1", [h.org.id]));
    expect(o.rows[0].name).toBe("Hôtel plateforme");
  });
});

describe("SEC-A3 intervention d'administration : motif et journal", () => {
  it("sans motif ou motif trop court : 400, rien ne change", async () => {
    const h = await hotel();
    const a = adminSession(await makePlatformAdmin());
    expect(await statusOf(suspendOrganization(a, { id: h.org.id }))).toBe(400);
    expect(await statusOf(suspendOrganization(a, { id: h.org.id, reason: "court" }))).toBe(400);
    expect(await statusOf(suspendOrganization(a, { id: h.org.id, reason: REASON, extra: "x" }))).toBe(400);
    const o = await admin((c) => c.query("SELECT status FROM organization WHERE id = $1", [h.org.id]));
    expect(o.rows[0].status).toBe("ACTIVE");
  });
  it("avec motif : suspension et ligne d'audit PLATFORM_ADMIN avec établissement visé, motif et résultat", async () => {
    const h = await hotel();
    const acc = await makePlatformAdmin("Alice Admin");
    expect(await statusOf(suspendOrganization(adminSession(acc), { id: h.org.id, reason: REASON }))).toBe("ok");
    const rows = await auditRows("action = 'admin.organization.suspend' AND target_organization_id = $1", [h.org.id]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actor_kind: "PLATFORM_ADMIN", actor_role: "PLATFORM_ADMIN", actor_user_id: acc.userId, organization_id: null,
      category: "ADMIN", outcome: "SUCCESS", reason: REASON, entity_type: "organization", entity_id: h.org.id,
    });
    const o = await admin((c) => c.query("SELECT status, suspended_reason FROM organization WHERE id = $1", [h.org.id]));
    expect(o.rows[0]).toMatchObject({ status: "SUSPENDED", suspended_reason: REASON });
  });
  it("identifiant inconnu : 404 ; déjà suspendu : 409", async () => {
    const h = await hotel();
    const a = adminSession(await makePlatformAdmin());
    expect(await statusOf(suspendOrganization(a, { id: "6f1c1f0e-86b9-4f4d-9a8a-0d6a6b5b3c11", reason: REASON }))).toBe(404);
    await suspendOrganization(a, { id: h.org.id, reason: REASON });
    expect(await statusOf(suspendOrganization(a, { id: h.org.id, reason: REASON }))).toBe(409);
  });
});

describe("CA-M1-8 / SEC-A7 suspension : accès coupé à la requête suivante", () => {
  it("établissement suspendu : tous ses membres refusés ; un autre établissement n'est pas touché ; réactivation rétablit", async () => {
    const h = await hotel();
    const other = await hotel();
    const a = adminSession(await makePlatformAdmin());
    const user = (m: typeof h.dir) => ({ userId: m.userId, email: m.email });
    expect((await resolveSession(user(h.dir))).kind).toBe("MEMBER");
    await suspendOrganization(a, { id: h.org.id, reason: REASON });
    for (const m of [h.dir, h.rec, h.men]) expect(await statusOf(resolveSession(user(m)))).toBe(403);
    expect((await resolveSession(user(other.dir))).kind).toBe("MEMBER");
    const denied = await auditRows("organization_id = $1 AND action = 'security.access_denied' AND metadata->>'reason' = 'ORGANIZATION_SUSPENDED'", [h.org.id]);
    expect(denied.length).toBe(3);
    await reactivateOrganization(a, { id: h.org.id, reason: "Facture réglée, accès rétabli" });
    expect((await resolveSession(user(h.dir))).kind).toBe("MEMBER");
  });
  it("compte suspendu : seul ce compte est refusé ; réactivation rétablit", async () => {
    const h = await hotel();
    const a = adminSession(await makePlatformAdmin());
    const user = (m: typeof h.dir) => ({ userId: m.userId, email: m.email });
    await suspendAccount(a, { id: h.rec.userId, reason: REASON });
    expect(await statusOf(resolveSession(user(h.rec)))).toBe(403);
    expect((await resolveSession(user(h.dir))).kind).toBe("MEMBER");
    await reactivateAccount(a, { id: h.rec.userId, reason: "Compte vérifié, accès rétabli" });
    expect((await resolveSession(user(h.rec))).kind).toBe("MEMBER");
    const logged = await auditRows("action IN ('admin.account.suspend','admin.account.reactivate') AND entity_id = (SELECT id FROM user_account WHERE user_id = $1)", [h.rec.userId]);
    expect(logged.map((r) => r.action)).toEqual(["admin.account.suspend", "admin.account.reactivate"]);
  });
});

describe("SEC-A8 garde-fous sur les comptes administrateurs", () => {
  it("l'administrateur ne peut pas se suspendre lui-même", async () => {
    const acc = await makePlatformAdmin();
    expect(await statusOf(suspendAccount(adminSession(acc), { id: acc.userId, reason: REASON }))).toBe(409);
  });
  it("deux administrateurs se suspendent en même temps : l'un des deux reste actif", async () => {
    // Isolé du reste : on suspend d'abord tous les autres administrateurs actifs créés par les tests précédents.
    await admin((c) => c.query("UPDATE user_account SET status = 'SUSPENDED', suspended_reason = 'nettoyage de test' WHERE user_id IN (SELECT user_id FROM platform_admin)"));
    const a1 = await makePlatformAdmin("Admin 1");
    const a2 = await makePlatformAdmin("Admin 2");
    const results = await Promise.allSettled([
      suspendAccount(adminSession(a1), { id: a2.userId, reason: REASON }),
      suspendAccount(adminSession(a2), { id: a1.userId, reason: REASON }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const active = await admin((c) => c.query("SELECT count(*)::int AS n FROM platform_admin pa JOIN user_account ua USING (user_id) WHERE pa.status = 'ACTIVE' AND ua.status = 'ACTIVE'"));
    expect(active.rows[0].n).toBe(1);
  });
});

describe("SEC-A9 / SEC-A10 création et cumul de rôles", () => {
  it("le rôle d'application ne peut ni insérer, ni modifier, ni supprimer un administrateur", async () => {
    const acc = await makePlatformAdmin();
    const c = new Client({ connectionString: cleanUrl(appUrl()) });
    await c.connect();
    await c.query("SET search_path = sejoura");
    try {
      for (const sql of [
        `INSERT INTO platform_admin (user_id) VALUES ('${acc.userId}')`,
        "UPDATE platform_admin SET status = 'SUSPENDED'",
        "DELETE FROM platform_admin",
      ]) expect((await failure(c.query(sql)))?.code, sql).toBe("42501");
    } finally { await c.end(); }
  });
  it("un administrateur ne peut pas devenir membre d'un hôtel (base de données)", async () => {
    const org = await makeOrg();
    const acc = await makePlatformAdmin();
    const err = await failure(admin((c) => c.query("INSERT INTO membership (organization_id, user_id, role) VALUES ($1,$2,'DIRECTOR')", [org.id, acc.userId])));
    expect(err?.message).toContain("dual_role");
  });
  it("un membre d'hôtel ne peut pas devenir administrateur (base de données)", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "RECEPTION");
    const err = await failure(admin((c) => c.query("INSERT INTO platform_admin (user_id) VALUES ($1)", [m.userId])));
    expect(err?.message).toContain("dual_role");
  });
  it("ajouter l'e-mail d'un administrateur comme membre : 409", async () => {
    const org = await makeOrg();
    const dir = await makeMember(org.id, "DIRECTOR");
    const adm = await makePlatformAdmin();
    expect(await statusOf(addMember(memberSession(dir), { email: adm.email, fullName: "Admin", role: "RECEPTION" }))).toBe(409);
  });
});

describe("SEC-A12 administrateur suspendu", () => {
  it("ligne d'administrateur suspendue : refusé à la résolution et par le jeton de plateforme", async () => {
    const acc = await makePlatformAdmin();
    const s = adminSession(acc);
    expect((await resolveSession({ userId: acc.userId, email: acc.email })).kind).toBe("PLATFORM_ADMIN");
    await admin((c) => c.query("UPDATE platform_admin SET status = 'SUSPENDED' WHERE user_id = $1", [acc.userId]));
    expect(await statusOf(resolveSession({ userId: acc.userId, email: acc.email }))).toBe(403);
    expect(await statusOf(requirePlatformAdmin(s))).toBe(403);
  });
  it("compte d'administrateur suspendu : refusé aussi avec une session déjà ouverte", async () => {
    const acc = await makePlatformAdmin();
    await admin((c) => c.query("UPDATE user_account SET status = 'SUSPENDED', suspended_reason = 'test' WHERE user_id = $1", [acc.userId]));
    expect(await statusOf(resolveSession({ userId: acc.userId, email: acc.email }))).toBe(403);
    expect(await statusOf(requirePlatformAdmin(adminSession(acc)))).toBe(403);
  });
});

describe("vérification d'intégrité par l'administrateur", () => {
  it("chaîne intègre, puis altérée : l'action est journalisée avec son résultat", async () => {
    const org = await makeOrg();
    for (let i = 0; i < 3; i++) await recordAudit(getDb(), { action: "auth.logout", organizationId: org.id, actorKind: "SYSTEM" });
    const a = adminSession(await makePlatformAdmin());
    expect(await verifyAuditIntegrity(a, { organizationId: org.id })).toEqual({ intact: true, firstBadSeq: null });
    await admin(async (c) => {
      await c.query("ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_update_delete");
      await c.query("UPDATE audit_log SET action = 'x.forged' WHERE organization_id = $1 AND seq = 2", [org.id]);
      await c.query("ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_update_delete");
    });
    expect(await verifyAuditIntegrity(a, { organizationId: org.id })).toEqual({ intact: false, firstBadSeq: 2 });
    const logged = await auditRows("action = 'admin.audit.verify' AND target_organization_id = $1", [org.id]);
    expect(logged.map((r) => r.outcome)).toEqual(["SUCCESS", "FAILED"]);
  });
});
