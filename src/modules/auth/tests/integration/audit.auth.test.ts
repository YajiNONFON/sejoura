import { describe, expect, it } from "vitest";
import { login, logout } from "../../index";
import { admin, auditRows, makeMember, makeOrg, memberSession } from "#tests/setup/factory";
import { statusOf } from "#tests/setup/helpers";
import { provider } from "#tests/setup/integration";
import { randomUUID } from "node:crypto";

const meta = () => ({ ipHash: `ip-${randomUUID()}`, userAgent: "vitest" });

describe("CA-M1-6 connexion et déconnexion journalisées", () => {
  it("une connexion réussie écrit l'utilisateur, le rôle, la date et le résultat, et met à jour lastLoginAt", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "RECEPTION", "Reine Réception");
    const s = await login({ email: m.email, password: "correct-horse-battery" }, meta());
    expect(s).toMatchObject({ kind: "MEMBER", role: "RECEPTION" });
    const rows = await auditRows("actor_user_id = $1 AND action = 'auth.login.success'", [m.userId]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ outcome: "SUCCESS", actor_kind: "MEMBER", actor_role: "RECEPTION", organization_id: org.id, category: "AUTH" });
    expect(rows[0].created_at).toBeInstanceOf(Date);
    const acc = await admin((c) => c.query("SELECT last_login_at FROM user_account WHERE user_id = $1", [m.userId]));
    expect(acc.rows[0].last_login_at).not.toBeNull();
  });

  it("un échec écrit un événement FAILED, et le message est identique pour un compte inconnu ou un mauvais mot de passe", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "RECEPTION");
    const unknown = login({ email: "personne@sejoura.test", password: "x" }, meta());
    const wrong = login({ email: m.email, password: "mauvais" }, meta());
    const messages = await Promise.all([unknown, wrong].map((p) => p.catch((e: Error) => e.message)));
    expect(messages[0]).toBe("Identifiants incorrects.");
    expect(messages[1]).toBe("Identifiants incorrects.");
    const rows = await auditRows("action = 'auth.login.failed' AND outcome = 'FAILED' AND actor_user_id IS NULL");
    expect(rows.length).toBeGreaterThanOrEqual(2);
    expect(rows.every((r) => r.actor_kind === "ANONYMOUS")).toBe(true);
  });

  it("la déconnexion écrit un événement et ferme la session côté fournisseur", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "DIRECTOR");
    await logout(memberSession(m), meta());
    expect(provider.signOuts).toEqual(["local"]);
    expect(await auditRows("actor_user_id = $1 AND action = 'auth.logout'", [m.userId])).toHaveLength(1);
  });

  it("un compte suspendu ne peut pas se connecter : 403, session fermée, tentative journalisée", async () => {
    const org = await makeOrg();
    const m = await makeMember(org.id, "RECEPTION");
    await admin((c) => c.query("UPDATE user_account SET status = 'SUSPENDED', suspended_reason = 'test de suspension' WHERE user_id = $1", [m.userId]));
    expect(await statusOf(login({ email: m.email, password: "correct-horse-battery" }, meta()))).toBe(403);
    expect(provider.signOuts).toContain("local");
    const rows = await auditRows("actor_user_id = $1 AND action = 'auth.login.failed' AND outcome = 'DENIED'", [m.userId]);
    expect(rows).toHaveLength(1);
  });
});

describe("SEC-08 limitation de débit persistante", () => {
  it("429 après 5 tentatives par e-mail, un seul événement de dépassement, compteur en base", async () => {
    const email = `limit-${randomUUID().slice(0, 8)}@sejoura.test`;
    const ip = `ip-${randomUUID()}`;
    const results: Array<number | "ok"> = [];
    for (let i = 0; i < 8; i++) results.push(await statusOf(login({ email, password: "x" }, { ipHash: ip, userAgent: "vitest" })));
    expect(results.slice(0, 5)).toEqual([403, 403, 403, 403, 403]);
    expect(results.slice(5)).toEqual([429, 429, 429]);
    const limited = await auditRows("action = 'security.rate_limited' AND ip_hash = $1", [ip]);
    expect(limited).toHaveLength(1);
    const counters = await admin((c) => c.query("SELECT count FROM rate_limit_counter WHERE key LIKE 'login:ip:%' AND key = $1", [`login:ip:${ip}`]));
    expect(counters.rows[0].count).toBe(8);
  });
});
