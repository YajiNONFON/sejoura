/** Détecte des secrets évidents dans les fichiers suivis (complète gitleaks en CI). */
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PATTERNS: Array<[string, RegExp]> = [
  ["clé privée", /-----BEGIN (RSA |EC |OPENSSH |)PRIVATE KEY-----/],
  ["jeton JWT", /eyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/],
  ["clé Supabase secrète", /sb_secret_[A-Za-z0-9_-]{10,}/],
  ["URL de base avec mot de passe réel", /postgres(ql)?:\/\/[^:\s/]+:(?!CHANGE_ME|postgres@|postgres:|\$\{|test_password)[^@\s]{6,}@(?!127\.0\.0\.1|localhost)/],
  ["clé AWS", /AKIA[0-9A-Z]{16}/],
];
const ALLOWED_FILES = [/^tests\//, /^scripts\/scan-secrets\.ts$/, /\.md$/, /package-lock\.json$/];

const files = execSync("git ls-files --cached --others --exclude-standard", { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).split("\n").filter(Boolean);
const hits: string[] = [];
for (const f of files) {
  if (ALLOWED_FILES.some((r) => r.test(f))) continue;
  let text: string;
  try { text = readFileSync(f, "utf8"); } catch { continue; }
  for (const [name, re] of PATTERNS) if (re.test(text)) hits.push(`${f} : ${name}`);
}
if (hits.length) {
  console.error("Secrets possibles détectés :\n" + hits.join("\n"));
  process.exit(1);
}
console.log(`OK : aucun secret détecté dans ${files.length} fichiers.`);
