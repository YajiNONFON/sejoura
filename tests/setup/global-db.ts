import { applyGrants, applyMigrations, withAdmin } from "../../scripts/lib/db-admin";
import { TEST_ADMIN_URL, TEST_APP_PASSWORD } from "./env";

/** Recrée le schéma `sejoura` à neuf (migrations + droits) avant les tests d'intégration. */
export default async function setup() {
  // Garde-fou : ces tests suppriment le schéma `sejoura`. Jamais sur une base qui n'est pas dédiée aux tests.
  const dbName = new URL(TEST_ADMIN_URL).pathname.replace("/", "");
  if (!/test/i.test(dbName)) {
    throw new Error(`Refus : TEST_DB_ADMIN_URL doit viser une base de test (nom contenant "test"), pas "${dbName}".`);
  }
  await withAdmin(TEST_ADMIN_URL, async (c) => {
    await c.query("DROP SCHEMA IF EXISTS sejoura CASCADE");
    await applyMigrations(c);
    await applyGrants(c, TEST_APP_PASSWORD);
  });
}
