import { describe, expect, it } from "vitest";
import { evaluateAccess } from "../../domain/access";

const active = { status: "ACTIVE" as const };
const suspended = { status: "SUSPENDED" as const };

describe("règle d'accès (CA-M1-8, SEC-A7, SEC-A12)", () => {
  it("compte inconnu : refusé", () => {
    expect(evaluateAccess({ account: null, admin: null, membership: null })).toEqual({ ok: false, reason: "NO_ACCOUNT" });
  });
  it("compte suspendu : refusé même avec une appartenance active", () => {
    expect(evaluateAccess({ account: suspended, admin: null, membership: { organizationStatus: "ACTIVE" } })).toEqual({ ok: false, reason: "ACCOUNT_SUSPENDED" });
  });
  it("sans appartenance : refusé", () => {
    expect(evaluateAccess({ account: active, admin: null, membership: null })).toEqual({ ok: false, reason: "NO_MEMBERSHIP" });
  });
  it("établissement suspendu : refusé", () => {
    expect(evaluateAccess({ account: active, admin: null, membership: { organizationStatus: "SUSPENDED" } })).toEqual({ ok: false, reason: "ORGANIZATION_SUSPENDED" });
  });
  it("membre actif d'un établissement actif : accepté", () => {
    expect(evaluateAccess({ account: active, admin: null, membership: { organizationStatus: "ACTIVE" } })).toEqual({ ok: true, as: "MEMBER" });
  });
  it("administrateur actif : accepté ; suspendu : refusé", () => {
    expect(evaluateAccess({ account: active, admin: active, membership: null })).toEqual({ ok: true, as: "PLATFORM_ADMIN" });
    expect(evaluateAccess({ account: active, admin: suspended, membership: null })).toEqual({ ok: false, reason: "ADMIN_SUSPENDED" });
  });
});
