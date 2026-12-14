import { describe, expect, it } from "vitest";
import { isAppError } from "@/shared/errors";
import { addMemberDto, changeRoleDto, orgAuditFilterDto, parseDto, platformAuditFilterDto, suspendDto, updateNameDto } from "../../dto";

function code(fn: () => unknown) {
  try { fn(); } catch (e) { return isAppError(e) ? e.status : "autre"; }
  return "ok";
}

describe("SEC-05 DTO stricts", () => {
  it("refuse un champ inconnu (organizationId, role, userId injectés)", () => {
    expect(code(() => parseDto(updateNameDto, { fullName: "A", organizationId: "x" }))).toBe(400);
    expect(code(() => parseDto(updateNameDto, { fullName: "A", role: "DIRECTOR" }))).toBe(400);
    expect(code(() => parseDto(addMemberDto, { email: "a@b.co", fullName: "A", role: "RECEPTION", organizationId: "x" }))).toBe(400);
  });
  it("refuse un rôle inconnu et un identifiant invalide", () => {
    expect(code(() => parseDto(addMemberDto, { email: "a@b.co", fullName: "A", role: "PLATFORM_ADMIN" }))).toBe(400);
    expect(code(() => parseDto(changeRoleDto, { membershipId: "pas-un-uuid", role: "RECEPTION" }))).toBe(400);
  });
  it("normalise l'e-mail", () => {
    expect(parseDto(addMemberDto, { email: "  Bob@Example.COM ", fullName: "Bob", role: "RECEPTION" }).email).toBe("bob@example.com");
  });
  it("SEC-A3 : un motif d'au moins 10 caractères est obligatoire", () => {
    const id = "6f1c1f0e-86b9-4f4d-9a8a-0d6a6b5b3c11";
    expect(code(() => parseDto(suspendDto, { id, reason: "court" }))).toBe(400);
    expect(code(() => parseDto(suspendDto, { id }))).toBe(400);
    expect(code(() => parseDto(suspendDto, { id, reason: "Paiement non réglé" }))).toBe("ok");
  });
  it("le journal d'un hôtel refuse l'identifiant d'établissement ; celui de la plateforme l'accepte", () => {
    const id = "6f1c1f0e-86b9-4f4d-9a8a-0d6a6b5b3c11";
    expect(code(() => parseDto(orgAuditFilterDto, { organizationId: id }))).toBe(400);
    expect(code(() => parseDto(platformAuditFilterDto, { organizationId: id }))).toBe("ok");
  });
  it("page par défaut 1, dates au format aaaa-mm-jj", () => {
    expect(parseDto(orgAuditFilterDto, {}).page).toBe(1);
    expect(code(() => parseDto(orgAuditFilterDto, { from: "09/12/2026" }))).toBe(400);
  });
});
