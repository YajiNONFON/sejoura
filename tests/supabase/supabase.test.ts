/**
 * Tests qui exigent Supabase local (`npx supabase start`) : NON EXÉCUTÉS par l'assistant de développement.
 * Lancer : SUPABASE_LOCAL=1 npm run test:supabase   (variables lues dans .env)
 */
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import "dotenv/config";

const enabled = process.env.SUPABASE_LOCAL === "1";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const service = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

describe.skipIf(!enabled)("SEC-09 la Data API Supabase n'expose rien du schéma sejoura", () => {
  const tables = ["organization", "user_account", "membership", "platform_admin", "audit_log", "rate_limit_counter"];
  it("clé publique : aucune table lisible", async () => {
    for (const t of tables) {
      for (const headers of [{} as Record<string, string>, { "Accept-Profile": "sejoura" } as Record<string, string>]) {
        const res = await fetch(`${url}/rest/v1/${t}?select=*&limit=1`, { headers: { apikey: anon, Authorization: `Bearer ${anon}`, ...headers } });
        expect(res.ok, `${t} ${JSON.stringify(headers)}`).toBe(false);
      }
    }
  });
  it("utilisateur connecté : toujours aucune table lisible", async () => {
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const email = `sec09-${randomUUID().slice(0, 8)}@sejoura.test`;
    const password = `Pw-${randomUUID()}`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    const client = createClient(url, anon, { auth: { persistSession: false } });
    const { data } = await client.auth.signInWithPassword({ email, password });
    const token = data.session?.access_token ?? "";
    for (const t of tables) {
      const res = await fetch(`${url}/rest/v1/${t}?select=*&limit=1`, { headers: { apikey: anon, Authorization: `Bearer ${token}`, "Accept-Profile": "sejoura" } });
      expect(res.ok, t).toBe(false);
    }
    if (created.data.user) await admin.auth.admin.deleteUser(created.data.user.id);
  });
});

describe.skipIf(!enabled)("CA-M1-3 / SEC-06 sessions réelles", () => {
  async function newUser() {
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const email = `sess-${randomUUID().slice(0, 8)}@sejoura.test`;
    const password = `Pw-${randomUUID()}`;
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    const client = createClient(url, anon, { auth: { persistSession: false } });
    const { data } = await client.auth.signInWithPassword({ email, password });
    return { admin, client, userId: created.data.user!.id, token: data.session!.access_token };
  }
  it("jeton valide accepté, jeton falsifié refusé", async () => {
    const u = await newUser();
    expect((await u.admin.auth.getUser(u.token)).data.user?.id).toBe(u.userId);
    expect((await u.admin.auth.getUser(u.token + "x")).data.user).toBeNull();
    await u.admin.auth.admin.deleteUser(u.userId);
  });
  it("déconnexion : le jeton n'est plus accepté (à confirmer sur votre version de Supabase)", async () => {
    const u = await newUser();
    await u.client.auth.signOut({ scope: "global" });
    expect((await u.admin.auth.getUser(u.token)).data.user).toBeNull();
    await u.admin.auth.admin.deleteUser(u.userId);
  });
  it("utilisateur supprimé : jeton refusé", async () => {
    const u = await newUser();
    await u.admin.auth.admin.deleteUser(u.userId);
    expect((await u.admin.auth.getUser(u.token)).data.user).toBeNull();
  });
});
