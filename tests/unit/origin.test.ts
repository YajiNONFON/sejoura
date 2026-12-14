import { describe, expect, it } from "vitest";
import { assertSameOrigin } from "@/shared/security/origin";
import { isAppError } from "@/shared/errors";

const h = (o: Record<string, string>) => new Headers(o);
const status = (fn: () => void) => { try { fn(); return 200; } catch (e) { return isAppError(e) ? e.status : 500; } };

describe("SEC-07 origine des mutations", () => {
  it("accepte la même origine", () => {
    expect(status(() => assertSameOrigin(h({ host: "app.example.com", origin: "https://app.example.com" })))).toBe(200);
  });
  it("refuse une origine étrangère", () => {
    expect(status(() => assertSameOrigin(h({ host: "app.example.com", origin: "https://evil.example.net" })))).toBe(403);
  });
  it("refuse une origine illisible", () => {
    expect(status(() => assertSameOrigin(h({ host: "app.example.com", origin: "pas une url" })))).toBe(403);
  });
  it("refuse une requête cross-site sans Origin", () => {
    expect(status(() => assertSameOrigin(h({ host: "app.example.com", "sec-fetch-site": "cross-site" })))).toBe(403);
  });
  it("accepte une requête same-origin sans Origin", () => {
    expect(status(() => assertSameOrigin(h({ host: "app.example.com", "sec-fetch-site": "same-origin" })))).toBe(200);
  });
});
