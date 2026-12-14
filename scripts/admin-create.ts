/**
 * Crée un Administrateur de la plateforme (SEC-A9) : uniquement par cette commande d'exploitation,
 * jamais depuis l'interface web. Usage : npm run admin:create -- --email a@b.c --name "Nom Prénom"
 * Le mot de passe initial vient de ADMIN_INITIAL_PASSWORD (14 caractères minimum) : à changer à la première connexion.
 */
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import { cleanUrl } from "./lib/db-admin";

function arg(name: string): string {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  if (!v) throw new Error(`Argument --${name} manquant.`);
  return v;
}
const need = (n: string) => {
  const v = process.env[n];
  if (!v) throw new Error(`${n} manquant (voir .env.example).`);
  return v;
};

async function main() {
  const email = arg("email").trim().toLowerCase();
  const name = arg("name").trim();
  const password = need("ADMIN_INITIAL_PASSWORD");
  if (password.length < 14) throw new Error("ADMIN_INITIAL_PASSWORD : 14 caractères minimum.");
  const supabase = createClient(need("NEXT_PUBLIC_SUPABASE_URL"), process.env.SUPABASE_SECRET_KEY ?? need("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  let userId: string | undefined;
  const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  userId = created.data.user?.id;
  if (!userId) {
    const list = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    userId = list.data.users.find((u) => u.email === email)?.id;
  }
  if (!userId) throw new Error("Création du compte d'authentification impossible.");

  const db = new Client({ connectionString: cleanUrl(need("DIRECT_URL")) });
  await db.connect();
  try {
    await db.query("SET search_path = sejoura");
    await db.query("BEGIN");
    await db.query("INSERT INTO user_account (user_id, email, full_name) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO NOTHING", [userId, email, name]);
    await db.query("INSERT INTO platform_admin (user_id) VALUES ($1)", [userId]); // échoue si le compte est déjà membre d'un hôtel
    await db.query(
      "SELECT audit_append(NULL,'SYSTEM'::actor_kind,NULL,NULL,'ADMIN'::audit_category,'platform_admin.create','SUCCESS'::audit_outcome,'account',$1::uuid,NULL,NULL,NULL,'cli','{}'::jsonb)",
      [userId],
    );
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    await db.end();
  }
  console.log(`Administrateur de la plateforme créé : ${email}`);
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
