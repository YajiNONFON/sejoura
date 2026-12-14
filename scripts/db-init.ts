import { withAdmin } from "./lib/db-admin";

// Crée le schéma `sejoura` avant `prisma migrate deploy` (Prisma y place son historique de migrations).
const url = process.env.DIRECT_URL;
if (!url) {
  console.error("DIRECT_URL est requis (voir .env.example).");
  process.exit(1);
}
withAdmin(url, (c) => c.query("CREATE SCHEMA IF NOT EXISTS sejoura"))
  .then(() => console.log("Schéma sejoura prêt."))
  .catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
