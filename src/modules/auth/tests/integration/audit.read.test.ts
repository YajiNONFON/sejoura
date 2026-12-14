import { describe, expect, it } from "vitest";
import { getDb } from "@/shared/db";
import { listOrganizationAudit, listPlatformAudit, recordAudit, requirePlatformAdmin, suspendOrganization } from "../../index";
import { adminSession, admin, makeMember, makeOrg, makePlatformAdmin, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";
import { localDate } from "@/shared/format";

async function setup() {
  const a = await makeOrg("Hôtel A");
  const b = await makeOrg("Hôtel B");
  const dirA = await makeMember(a.id, "DIRECTOR");
  const recA = await makeMember(a.id, "RECEPTION");
  const menA = await makeMember(a.id, "HOUSEKEEPING");
  const dirB = await makeMember(b.id, "DIRECTOR");
  return { a, b, sDirA: memberSession(dirA, "Hôtel A"), sRecA: memberSession(recA, "Hôtel A"), sMenA: memberSession(menA, "Hôtel A"), dirA, dirB, sDirB: memberSession(dirB, "Hôtel B") };
}

describe("CA-M1-9 journal de l'hôtel", () => {
  it("le Directeur ne voit que les événements de son hôtel", async () => {
    const t = await setup();
    await recordAudit(getDb(), { action: "auth.logout", session: t.sDirA });
    await recordAudit(getDb(), { action: "auth.logout", session: t.sDirB });
    const out = await listOrganizationAudit(t.sDirA, {});
    expect(out.total).toBe(1);
    expect(out.rows.every((r) => r.organizationId === t.a.id)).toBe(true);
  });
  it("Réception et Ménage : 403", async () => {
    const t = await setup();
    expect(await statusOf(listOrganizationAudit(t.sRecA, {}))).toBe(403);
    expect(await statusOf(listOrganizationAudit(t.sMenA, {}))).toBe(403);
  });
  it("A7 : les interventions de l'administration visant l'hôtel apparaissent, avec leur motif, sans exposer d'autre hôtel", async () => {
    const t = await setup();
    const adm = adminSession(await makePlatformAdmin());
    await suspendOrganization(adm, { id: t.a.id, reason: "Contrat résilié par écrit" });
    await suspendOrganization(adm, { id: t.b.id, reason: "Autre établissement concerné" });
    const out = await listOrganizationAudit(t.sDirA, {});
    const adminRows = out.rows.filter((r) => r.actorKind === "PLATFORM_ADMIN");
    expect(adminRows).toHaveLength(1);
    expect(adminRows[0]).toMatchObject({ action: "admin.organization.suspend", reason: "Contrat résilié par écrit", targetOrganizationId: t.a.id });
  });
  it("filtres : résultat, catégorie, période, utilisateur", async () => {
    const t = await setup();
    await recordAudit(getDb(), { action: "auth.logout", session: t.sDirA });
    await recordAudit(getDb(), { action: "security.access_denied", outcome: "DENIED", session: t.sRecA, metadata: { action: "members.list" } });
    const today = localDate(new Date());
    expect((await listOrganizationAudit(t.sDirA, { outcome: "DENIED" })).rows.map((r) => r.action)).toEqual(["security.access_denied"]);
    expect((await listOrganizationAudit(t.sDirA, { category: "AUTH" })).rows.map((r) => r.action)).toEqual(["auth.logout"]);
    expect((await listOrganizationAudit(t.sDirA, { from: today, to: today })).total).toBe(2);
    expect((await listOrganizationAudit(t.sDirA, { from: "2999-01-01" })).total).toBe(0);
    expect((await listOrganizationAudit(t.sDirA, { to: "2000-01-01" })).total).toBe(0);
    expect((await listOrganizationAudit(t.sDirA, { actorUserId: t.sRecA.userId })).total).toBe(1);
  });
  it("période inversée : 400 ; identifiant d'établissement fourni : 400", async () => {
    const t = await setup();
    expect(await statusOf(listOrganizationAudit(t.sDirA, { from: "2026-12-10", to: "2026-12-01" }))).toBe(400);
    expect(await statusOf(listOrganizationAudit(t.sDirA, { organizationId: t.b.id }))).toBe(400);
  });
  it("pagination : 25 lignes par page, total exact", async () => {
    const t = await setup();
    for (let i = 0; i < 30; i++) await recordAudit(getDb(), { action: "auth.logout", session: t.sDirA });
    const p1 = await listOrganizationAudit(t.sDirA, { page: 1 });
    const p2 = await listOrganizationAudit(t.sDirA, { page: "2" });
    expect(p1.total).toBe(30);
    expect(p1.rows).toHaveLength(25);
    expect(p2.rows).toHaveLength(5);
  });
});

describe("journal de la plateforme", () => {
  it("l'administrateur filtre par établissement ; un rôle d'hôtel n'obtient pas le jeton", async () => {
    const t = await setup();
    await recordAudit(getDb(), { action: "auth.logout", session: t.sDirA });
    await recordAudit(getDb(), { action: "auth.logout", session: t.sDirB });
    const adm = adminSession(await makePlatformAdmin());
    const ctx = await requirePlatformAdmin(adm);
    expect((await listPlatformAudit(ctx, { organizationId: t.a.id })).rows.every((r) => r.organizationId === t.a.id)).toBe(true);
    expect((await listPlatformAudit(ctx, { organizationId: t.b.id })).total).toBe(1);
    expect(await statusOf(requirePlatformAdmin(t.sDirA))).toBe(403);
    void admin;
  });
});
