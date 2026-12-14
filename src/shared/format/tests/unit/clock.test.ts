import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatFcfa, initials, localDate } from "../../index";

describe("passage de minuit : jour local Africa/Porto-Novo (UTC+1), jamais UTC", () => {
  it("23:30 UTC est déjà le lendemain à Cotonou", () => {
    const instant = new Date("2026-12-09T23:30:00Z");
    expect(instant.toISOString().slice(0, 10)).toBe("2026-12-09");
    expect(localDate(instant)).toBe("2026-12-10");
  });
  it("22:59 UTC est encore le même jour à Cotonou", () => {
    expect(localDate(new Date("2026-12-09T22:59:00Z"))).toBe("2026-12-09");
  });
  it("formate jj/MM/aa et l'heure locale", () => {
    expect(formatDate(new Date("2026-12-09T23:30:00Z"))).toBe("10/12/26");
    expect(formatDateTime(new Date("2026-12-09T23:30:00Z"))).toBe("10/12/26 00:30");
  });
});

describe("formats", () => {
  it("FCFA avec séparateur de milliers", () => {
    expect(formatFcfa(1050000)).toBe("1\u202f050\u202f000 FCFA");
  });
  it("initiales", () => {
    expect(initials("Sonia Akpovi")).toBe("SA");
    expect(initials("  madonna ")).toBe("M");
  });
});
