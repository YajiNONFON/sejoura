/** Règles d'architecture (docs/modules.md) vérifiées en CI : une violation fait échouer la build. */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Aucune dépendance circulaire.",
      from: {},
      to: { circular: true },
    },
    {
      name: "domain-is-pure",
      severity: "error",
      comment: "domain/ n'importe ni Next, ni Prisma, ni Supabase, ni la base, ni le réseau.",
      from: { path: "^src/modules/[^/]+/domain/" },
      to: { path: ["^node_modules/(next|react|@prisma|@supabase|pg|zod)/", "^src/generated/", "^src/shared/(db|auth)/", "^src/modules/[^/]+/(repositories|services|controllers)/"] },
    },
    {
      name: "prisma-only-in-repositories",
      severity: "error",
      comment: "Seuls les repositories (et shared/db) importent le client Prisma.",
      from: { pathNot: ["^src/modules/[^/]+/repositories/", "^src/shared/db/", "^src/modules/[^/]+/tests/", "^tests/", "^scripts/"] },
      to: { path: "^src/generated/prisma" },
    },
    {
      name: "modules-only-through-index",
      severity: "error",
      comment: "Un module n'en importe un autre que par son index.ts.",
      from: { path: "^src/modules/([^/]+)/", pathNot: "^src/modules/[^/]+/tests/" },
      to: { path: "^src/modules/([^/]+)/(?!index\\.ts$)", pathNot: "^src/modules/$1/" },
    },
    {
      name: "app-only-calls-module-index",
      severity: "error",
      comment: "src/app n'appelle que l'interface publique des modules (index.ts) ; seule exception : constantes pures du domaine.",
      from: { path: "^src/app/" },
      to: { path: "^src/modules/[^/]+/(controllers|services|repositories|dto)/" },
    },
    {
      name: "shared-does-not-know-modules",
      severity: "error",
      comment: "shared/ ne dépend d'aucun module (sauf les types de l'interface publique pour l'UI).",
      from: { path: "^src/shared/", pathNot: "^src/shared/ui/" },
      to: { path: "^src/modules/" },
    },
    {
      name: "no-orphan-modules-import-from-tests",
      severity: "error",
      comment: "Le code de production n'importe jamais de test.",
      from: { path: "^src/", pathNot: "(^src/.*/tests/|\\.test\\.ts$)" },
      to: { path: "(^|/)tests/" },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.json" },
    doNotFollow: { path: "node_modules" },
    exclude: { path: "^src/generated/" },
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "require", "node", "default"] },
  },
};
