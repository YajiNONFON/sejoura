import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const PUBLIC_PAGES = ["src/app/login/page.tsx", "src/app/acces-refuse/page.tsx"];

describe("SEC-01 chaque page privée appelle un garde de session côté serveur (contrôle statique)", () => {
  const pages = walk("src/app").filter((f) => f.endsWith("page.tsx") && !PUBLIC_PAGES.includes(f.replaceAll("\\", "/")));
  it("il existe des pages privées à contrôler", () => expect(pages.length).toBeGreaterThan(3));
  for (const page of pages) {
    it(`${page} appelle un contrôleur gardé`, () => {
      const src = readFileSync(page, "utf8");
      expect(/currentSessionOrRedirect|teamPageController|settingsPageController|roomsPageController/.test(src)).toBe(true);
    });
  }
  it("le layout de l'espace hôtel exige une session", () => {
    expect(readFileSync("src/app/(app)/layout.tsx", "utf8")).toContain("currentSessionOrRedirect");
  });
});

describe("SEC-07 chaque contrôleur de mutation passe par le contrôle d'origine", () => {
  const files = [...walk("src/modules/auth/controllers"), ...walk("src/modules/rooms/controllers")].filter((f) => /\.controller\.ts$/.test(f));
  for (const f of files) {
    it(`${f} utilise mutationContext ou assertSameOrigin`, () => {
      const src = readFileSync(f, "utf8");
      expect(/mutationContext|assertSameOrigin/.test(src)).toBe(true);
    });
  }
});

describe("aucune clé secrète exposée au navigateur", () => {
  it("la clé de service n'est jamais préfixée NEXT_PUBLIC_", () => {
    const all = walk("src").filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => readFileSync(f, "utf8")).join("\n");
    expect(all).not.toMatch(/NEXT_PUBLIC_[A-Z_]*SERVICE[A-Z_]*/);
  });
});
