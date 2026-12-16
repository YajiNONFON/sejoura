/**
 * Données de démonstration (fictives) : 2 hôtels, 4 comptes d'hôtel, 1 administrateur de plateforme,
 * quelques événements d'audit. Idempotent. Le mot de passe de démo vient de SEED_DEMO_PASSWORD.
 */
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { cleanUrl } from "./lib/db-admin";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} manquant (voir .env.example).`);
  return v;
}

const DEMO = [
  { key: "dir", email: "directrice@alizes.sejoura.test", name: "Sonia Akpovi", org: "alizes", role: "DIRECTOR" },
  { key: "rec", email: "reception@alizes.sejoura.test", name: "Koffi Adjovi", org: "alizes", role: "RECEPTION" },
  { key: "men", email: "menage@alizes.sejoura.test", name: "Awa Diallo", org: "alizes", role: "HOUSEKEEPING" },
  { key: "dir2", email: "directeur@ocean.sejoura.test", name: "Yves Kpadonou", org: "ocean", role: "DIRECTOR" },
  { key: "adm", email: "admin@sejoura.test", name: "Admin Plateforme", org: null, role: "PLATFORM_ADMIN" },
] as const;

async function main() {
  const password = need("SEED_DEMO_PASSWORD");
  if (password.length < 12) throw new Error("SEED_DEMO_PASSWORD : 12 caractères minimum.");
  const supabase = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), process.env.SUPABASE_SECRET_KEY ?? need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });

  const ids = new Map<string, string>();
  for (const u of DEMO) {
    const created = await supabase.auth.admin.createUser({ email: u.email, password, email_confirm: true });
    if (created.data.user) {
      ids.set(u.key, created.data.user.id);
      continue;
    }
    const list = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existing = list.data.users.find((x) => x.email === u.email);
    if (!existing) throw new Error(`Création impossible pour ${u.email}.`);
    ids.set(u.key, existing.id);
  }

  const db = new Client({ connectionString: cleanUrl(need("DIRECT_URL")) });
  await db.connect();
  try {
    await db.query("SET search_path = sejoura");
    await db.query("BEGIN");
    const orgIds = new Map<string, string>();
    for (const [slug, name] of [["alizes", "Résidence Les Alizés"], ["ocean", "Hôtel de l'Océan (démo)"]] as const) {
      const r = await db.query<{ id: string }>(
        "INSERT INTO organization (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id",
        [name, slug],
      );
      orgIds.set(slug, r.rows[0]!.id);
    }
    for (const u of DEMO) {
      const userId = ids.get(u.key)!;
      await db.query(
        "INSERT INTO user_account (user_id, email, full_name) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO NOTHING",
        [userId, u.email, u.name],
      );
      if (u.role === "PLATFORM_ADMIN") {
        await db.query("INSERT INTO platform_admin (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING", [userId]);
      } else {
        await db.query(
          "INSERT INTO membership (organization_id, user_id, role) VALUES ($1,$2,$3::role) ON CONFLICT (organization_id, user_id) DO NOTHING",
          [orgIds.get(u.org!)!, userId, u.role],
        );
      }
    }
    // Chambres : « Résidence Les Alizés » = 24 chambres sur 3 étages (8 par étage), un second petit hôtel pour l'isolation.
    const RATES = { STANDARD: 25000, CONFORT: 35000, SUITE: 60000 } as const;
    const ROOM_SPECS: Array<[string, "STANDARD" | "CONFORT" | "SUITE", number, "LIBRE" | "OCCUPEE" | "A_NETTOYER" | "MAINTENANCE"]> = [];
    for (let floor = 1; floor <= 3; floor++) {
      for (let n = 1; n <= 8; n++) {
        const type = floor === 1 ? "STANDARD" : floor === 2 ? "CONFORT" : n <= 6 ? "CONFORT" : "SUITE";
        const state = n <= 3 && floor !== 3 ? "OCCUPEE" : floor === 2 && n === 5 ? "A_NETTOYER" : floor === 3 && n === 4 ? "A_NETTOYER" : floor === 1 && n === 8 ? "MAINTENANCE" : "LIBRE";
        ROOM_SPECS.push([`${floor}0${n}`, type, floor, state]);
      }
    }
    for (const [number, type, floor, state] of ROOM_SPECS) {
      await db.query(
        "INSERT INTO room (organization_id, number, type, floor, rate, state) VALUES ($1,$2,$3::room_type,$4,$5,$6::room_state) ON CONFLICT (organization_id, number) DO NOTHING",
        [orgIds.get("alizes")!, number, type, floor, RATES[type], state],
      );
    }
    for (const [number, type] of [["1", "STANDARD"], ["2", "STANDARD"], ["3", "CONFORT"], ["4", "SUITE"], ["5", "SUITE"], ["6", "STANDARD"]] as const) {
      await db.query(
        "INSERT INTO room (organization_id, number, type, floor, rate) VALUES ($1,$2,$3::room_type,1,$4) ON CONFLICT (organization_id, number) DO NOTHING",
        [orgIds.get("ocean")!, number, type, RATES[type]],
      );
    }

    // Événements d'exemple pour montrer le journal (connexions réussies, échecs, accès refusé).
    const org = orgIds.get("alizes")!;
    const dir = ids.get("dir")!;
    const rec = ids.get("rec")!;
    const append = (o: string | null, kind: string, user: string | null, role: string | null, cat: string, action: string, outcome: string, meta = "{}") =>
      db.query("SELECT audit_append($1::uuid,$2::actor_kind,$3::uuid,$4,$5::audit_category,$6,$7::audit_outcome,NULL,NULL,NULL,NULL,NULL,'seed',$8::jsonb)", [o, kind, user, role, cat, action, outcome, meta]);
    await append(org, "MEMBER", dir, "DIRECTOR", "AUTH", "auth.login.success", "SUCCESS");
    await append(org, "MEMBER", rec, "RECEPTION", "AUTH", "auth.login.success", "SUCCESS");
    await append(null, "ANONYMOUS", null, null, "AUTH", "auth.login.failed", "FAILED", '{"reason":"bad_credentials"}');
    await append(org, "MEMBER", rec, "RECEPTION", "SECURITY", "security.access_denied", "DENIED", '{"action":"members.list"}');
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    await db.end();
  }
  console.log("Données de démonstration prêtes. Comptes :");
  for (const u of DEMO) console.log(`  ${u.role.padEnd(15)} ${u.email}`);
  console.log("Mot de passe : la valeur de SEED_DEMO_PASSWORD.");
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
