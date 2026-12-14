/**
 * CA-M1-1 : la CI doit échouer quand une règle d'architecture est violée.
 * On crée temporairement un import interdit, on vérifie que depcruise échoue, puis on le supprime.
 */
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";

const violation = "src/modules/auth/domain/__arch_violation.ts";
const run = () => spawnSync("npx", ["depcruise", "src", "--config", ".dependency-cruiser.cjs"], { encoding: "utf8", shell: true });

const clean = run();
if (clean.status !== 0) {
  console.error("Le dépôt sain doit passer les règles d'architecture.\n" + clean.stdout + clean.stderr);
  process.exit(1);
}
writeFileSync(violation, 'import { getDb } from "@/shared/db";\nexport const x = getDb;\n');
try {
  const broken = run();
  if (broken.status === 0) {
    console.error("ÉCHEC : un import interdit n'a pas fait échouer la vérification.");
    process.exit(1);
  }
  console.log("OK : la vérification échoue bien sur un import interdit, et passe sur le dépôt sain.");
} finally {
  rmSync(violation, { force: true });
}
