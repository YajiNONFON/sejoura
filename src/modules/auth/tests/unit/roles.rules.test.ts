import { describe, expect, it } from "vitest";
import { wouldLeaveNoDirector } from "../../domain/roles";

describe("CA-M1-5 dernier Directeur", () => {
  it("refuse de retirer ou rétrograder le seul Directeur actif", () => {
    expect(wouldLeaveNoDirector({ activeDirectors: 1, targetIsActiveDirector: true, targetStaysDirector: false })).toBe(true);
  });
  it("accepte quand un autre Directeur reste", () => {
    expect(wouldLeaveNoDirector({ activeDirectors: 2, targetIsActiveDirector: true, targetStaysDirector: false })).toBe(false);
  });
  it("accepte de modifier un membre qui n'est pas Directeur", () => {
    expect(wouldLeaveNoDirector({ activeDirectors: 1, targetIsActiveDirector: false, targetStaysDirector: false })).toBe(false);
  });
  it("accepte de garder le rôle Directeur", () => {
    expect(wouldLeaveNoDirector({ activeDirectors: 1, targetIsActiveDirector: true, targetStaysDirector: true })).toBe(false);
  });
});
