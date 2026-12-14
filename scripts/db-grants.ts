import { applyGrants, withAdmin } from "./lib/db-admin";

const admin = process.env.DIRECT_URL;
const password = process.env.SEJOURA_APP_DB_PASSWORD;
if (!admin || !password) {
  console.error("DIRECT_URL et SEJOURA_APP_DB_PASSWORD sont requis.");
  process.exit(1);
}
withAdmin(admin, (c) => applyGrants(c, password))
  .then(() => console.log("Droits du rôle sejoura_app appliqués."))
  .catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
