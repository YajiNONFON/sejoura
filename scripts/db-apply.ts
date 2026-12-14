import { applyPendingMigrations, withAdmin } from "./lib/db-admin";

/** Applique les migrations SQL du dépôt qui ne l'ont pas encore été. Relançable sans risque. */
const url = process.env.DIRECT_URL;
if (!url) {
  console.error("DIRECT_URL est requis (voir .env.example).");
  process.exit(1);
}
withAdmin(url, (c) => applyPendingMigrations(c))
  .then((done) => console.log(done.length ? `Migrations appliquées : ${done.join(", ")}` : "Base déjà à jour."))
  .catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
