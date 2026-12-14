import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

const root = process.cwd();

/** Retire le paramètre ?schema= que pg ne comprend pas. */
export function cleanUrl(url: string): string {
  const u = new URL(url);
  u.searchParams.delete("schema");
  return u.toString();
}

export async function withAdmin<T>(adminUrl: string, fn: (c: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: cleanUrl(adminUrl) });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Applique les migrations SQL du dépôt (équivalent de `prisma migrate deploy`, pour l'environnement de test). */
export async function applyMigrations(c: Client): Promise<void> {
  const { readdirSync } = await import("node:fs");
  const dir = join(root, "prisma", "migrations");
  const folders = readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const f of folders) {
    await c.query(readFileSync(join(dir, f, "migration.sql"), "utf8"));
  }
}

/** Crée le rôle d'application et pose ses droits. Le mot de passe vient de l'environnement. */
export async function applyGrants(c: Client, appPassword: string): Promise<void> {
  if (!/^[A-Za-z0-9_\-+=.]{12,}$/.test(appPassword)) {
    throw new Error("SEJOURA_APP_DB_PASSWORD invalide : 12 caractères minimum, lettres, chiffres et _-+=. seulement.");
  }
  const sql = readFileSync(join(root, "prisma", "sql", "grants.sql"), "utf8").replaceAll("__APP_PASSWORD__", appPassword);
  await c.query(sql);
}

/**
 * Applique uniquement les migrations pas encore appliquées (suivi dans sejoura.app_migrations).
 * Utilisé pour les bases hébergées ; indépendant de la CLI Prisma.
 */
export async function applyPendingMigrations(c: Client): Promise<string[]> {
  const { readdirSync } = await import("node:fs");
  await c.query("CREATE SCHEMA IF NOT EXISTS sejoura");
  await c.query("CREATE TABLE IF NOT EXISTS sejoura.app_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await c.query<{ name: string }>("SELECT name FROM sejoura.app_migrations")).rows.map((r) => r.name));
  const dir = join(root, "prisma", "migrations");
  const folders = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const applied: string[] = [];
  for (const f of folders) {
    if (done.has(f)) continue;
    await c.query("BEGIN");
    try {
      await c.query(readFileSync(join(dir, f, "migration.sql"), "utf8"));
      await c.query("INSERT INTO sejoura.app_migrations (name) VALUES ($1)", [f]);
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    }
    applied.push(f);
  }
  return applied;
}
