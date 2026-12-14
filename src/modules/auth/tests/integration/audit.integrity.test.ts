import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { cleanUrl } from "../../../../../scripts/lib/db-admin";
import { recordAudit } from "../../index";
import { getDb } from "@/shared/db";
import { admin, makeMember, makeOrg, memberSession } from "#tests/setup/factory";
import { appUrl } from "#tests/setup/env";
import { login } from "../../index";
import { auditRepository } from "../../repositories/audit.repository";

async function asApp<T>(fn: (c: Client) => Promise<T>) {
  const c = new Client({ connectionString: cleanUrl(appUrl()) });
  await c.connect();
  await c.query("SET search_path = sejoura");
  try { return await fn(c); } finally { await c.end(); }
}
const failure = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return e as Error & { code?: string }; } };

const INSERT = `INSERT INTO audit_log (seq, actor_kind, category, action, outcome, prev_hash, hash) VALUES (1,'SYSTEM','ADMIN','x.y','SUCCESS','a','b')`;

describe("SEC-A4 le journal ne se modifie pas et ne se supprime pas", () => {
  it("le rôle d'application ne peut ni insérer, ni modifier, ni supprimer, ni vider la table", async () => {
    await asApp(async (c) => {
      for (const sql of [INSERT, "UPDATE audit_log SET action = 'hack'", "DELETE FROM audit_log", "TRUNCATE audit_log"]) {
        const err = await failure(c.query(sql));
        expect(err?.code, sql).toBe("42501");
      }
      expect((await c.query("SELECT count(*)::int AS n FROM audit_log WHERE action IN ('hack', 'x.y') AND prev_hash = 'a'")).rows[0].n).toBe(0);
    });
  });
  it("même le propriétaire est bloqué par le trigger (UPDATE, DELETE, TRUNCATE)", async () => {
    const org = await makeOrg();
    await recordAudit(getDb(), { action: "auth.logout", organizationId: org.id, actorKind: "SYSTEM" });
    await admin(async (c) => {
      for (const sql of ["UPDATE audit_log SET action = 'hack'", "DELETE FROM audit_log", "TRUNCATE audit_log"]) {
        const err = await failure(c.query(sql));
        expect(err?.message, sql).toContain("audit_log_immutable");
      }
    });
  });
  it("l'application ne peut écrire que par audit_append", async () => {
    const org = await makeOrg();
    await asApp(async (c) => {
      const r = await c.query("SELECT audit_append($1,'SYSTEM',NULL,NULL,'ADMIN','x.y','SUCCESS',NULL,NULL,NULL,NULL,NULL,NULL,'{}'::jsonb) AS seq", [org.id]);
      expect(Number(r.rows[0].seq)).toBe(1);
    });
  });
});

describe("chaîne de hachage", () => {
  it("20 écritures simultanées : numéros contigus 1 à 20 et chaîne intègre", async () => {
    const org = await makeOrg();
    await Promise.all(Array.from({ length: 20 }, () => recordAudit(getDb(), { action: "auth.logout", organizationId: org.id, actorKind: "SYSTEM" })));
    const rows = await admin((c) => c.query("SELECT seq FROM audit_log WHERE organization_id = $1 ORDER BY seq", [org.id]));
    expect(rows.rows.map((r) => Number(r.seq))).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(await auditRepository.verify(getDb(), org.id)).toBeNull();
  });
  it("chaque établissement a sa propre chaîne", async () => {
    const [a, b] = [await makeOrg(), await makeOrg()];
    await recordAudit(getDb(), { action: "auth.logout", organizationId: a.id, actorKind: "SYSTEM" });
    await recordAudit(getDb(), { action: "auth.logout", organizationId: b.id, actorKind: "SYSTEM" });
    const rows = await admin((c) => c.query("SELECT seq FROM audit_log WHERE organization_id = ANY($1)", [[a.id, b.id]]));
    expect(rows.rows.map((r) => Number(r.seq))).toEqual([1, 1]);
  });
});

describe("SEC-A6 une altération par un rôle privilégié est détectée", () => {
  async function tamper(sql: string, org: string) {
    await admin(async (c) => {
      await c.query("ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_update_delete");
      try { await c.query(sql, [org]); } finally { await c.query("ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_update_delete"); }
    });
  }
  async function chain() {
    const org = await makeOrg();
    for (let i = 0; i < 4; i++) await recordAudit(getDb(), { action: "auth.logout", organizationId: org.id, actorKind: "SYSTEM" });
    expect(await auditRepository.verify(getDb(), org.id)).toBeNull();
    return org.id;
  }
  it("contenu modifié : renvoie la ligne en défaut", async () => {
    const org = await chain();
    await tamper("UPDATE audit_log SET action = 'x.forged' WHERE organization_id = $1 AND seq = 2", org);
    expect(Number(await auditRepository.verify(getDb(), org))).toBe(2);
  });
  it("ligne supprimée : détectée à la ligne suivante", async () => {
    const org = await chain();
    await tamper("DELETE FROM audit_log WHERE organization_id = $1 AND seq = 2", org);
    expect(Number(await auditRepository.verify(getDb(), org))).toBe(3);
  });
  it("résultat modifié (échec transformé en succès) : détecté", async () => {
    const org = await chain();
    await tamper("UPDATE audit_log SET outcome = 'FAILED' WHERE organization_id = $1 AND seq = 4", org);
    expect(Number(await auditRepository.verify(getDb(), org))).toBe(4);
  });
});

describe("SEC-A5 aucun secret dans le journal", () => {
  it("mot de passe, jeton, clé, e-mail et téléphone injectés ne sont jamais écrits", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "DIRECTOR");
    const marker = `SECRET${randomUUID().slice(0, 8)}`;
    const jwt = `eyJhbGciOiJIUzI1NiJ9.${marker}.signature`;
    await recordAudit(getDb(), {
      action: "member.add",
      session: memberSession(m),
      metadata: { role: "RECEPTION", password: marker, token: jwt, apiKey: marker, email: `${marker}@secret.example`, phone: "+22997000000", nested: { password: marker } },
    });
    const attemptedEmail = `${marker.toLowerCase()}@secret.example`;
    await login({ email: attemptedEmail, password: marker }, { ipHash: "ip-test", userAgent: "vitest" }).catch(() => undefined);
    const hits = await admin((c) => c.query("SELECT count(*)::int AS n FROM audit_log WHERE audit_log::text ILIKE $1", [`%${marker}%`]));
    expect(hits.rows[0].n).toBe(0);
    const stored = await admin((c) => c.query("SELECT metadata FROM audit_log WHERE actor_user_id = $1 AND action = 'member.add'", [m.userId]));
    expect(stored.rows[0].metadata).toEqual({ role: "RECEPTION" });
  });
});
