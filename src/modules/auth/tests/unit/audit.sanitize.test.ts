import { describe, expect, it } from "vitest";
import { sanitizeMetadata } from "../../domain/audit-sanitize";

describe("SEC-A5 métadonnées d'audit (liste blanche et masquage)", () => {
  it("écarte toute clé absente de la liste blanche", () => {
    expect(sanitizeMetadata("member.add", { role: "RECEPTION", password: "x", token: "y", extra: 1 })).toEqual({ role: "RECEPTION" });
  });
  it("une action inconnue ne garde rien", () => {
    expect(sanitizeMetadata("auth.logout", { anything: "x" })).toEqual({});
  });
  it("masque un e-mail, un téléphone et un jeton même dans une clé autorisée", () => {
    expect(sanitizeMetadata("auth.login.failed", { reason: "bob@example.com" })).toEqual({ reason: "[masqué]" });
    expect(sanitizeMetadata("auth.login.failed", { reason: "+229 97 00 00 00" })).toEqual({ reason: "[masqué]" });
    expect(sanitizeMetadata("auth.login.failed", { reason: "eyJhbGciOiJIUzI1NiJ9.payload.sig" })).toEqual({ reason: "[masqué]" });
    expect(sanitizeMetadata("auth.login.failed", { reason: "A".repeat(40) })).toEqual({ reason: "[masqué]" });
  });
  it("garde un motif technique court", () => {
    expect(sanitizeMetadata("auth.login.failed", { reason: "bad_credentials" })).toEqual({ reason: "bad_credentials" });
  });
  it("ignore les objets imbriqués", () => {
    expect(sanitizeMetadata("member.add", { role: { nested: "x" } })).toEqual({});
  });
});
