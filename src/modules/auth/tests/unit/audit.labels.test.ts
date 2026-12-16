import { describe, expect, it } from "vitest";
import { ACTION_LABELS, CATEGORY_LABELS, PERMISSION_LABELS, actionLabel, describeAudit } from "../../domain/audit-labels";
import { ACTIONS } from "../../domain/permissions";

describe("journal : libellés en français clair", () => {
  it("chaque événement a un libellé sans code technique (ni point, ni underscore)", () => {
    for (const [code, label] of Object.entries(ACTION_LABELS)) {
      expect(label.length, code).toBeGreaterThan(5);
      expect(label, code).not.toMatch(/[._]/);
    }
  });
  it("chaque permission et chaque catégorie a un libellé", () => {
    for (const a of ACTIONS) expect(PERMISSION_LABELS[a], a).toBeTruthy();
    expect(Object.values(CATEGORY_LABELS).every((l) => l.length > 3)).toBe(true);
  });
  it("événement inconnu : libellé neutre, jamais le code brut", () => {
    expect(actionLabel("quelque.chose_de.nouveau")).toBe("Événement");
  });
  it("détails lisibles", () => {
    expect(describeAudit({ action: "room.state_change", metadata: { number: "108", from: "LIBRE", to: "MAINTENANCE", origin: "manual" } })).toBe("Chambre 108 : de « Libre » à « Maintenance »");
    expect(describeAudit({ action: "room.state_change", metadata: { number: "101", from: "LIBRE", to: "OCCUPEE", origin: "stay" } })).toContain("arrivée ou départ");
    expect(describeAudit({ action: "room.rate_change", metadata: { number: "201", from: 35000, to: 40000 } })).toBe("Chambre 201 : 35\u202f000 FCFA → 40\u202f000 FCFA par nuit");
    expect(describeAudit({ action: "member.change_role", metadata: { from: "RECEPTION", to: "HOUSEKEEPING" } })).toBe("Réception → Ménage");
    expect(describeAudit({ action: "security.access_denied", metadata: { action: "members.list" } })).toBe("Tentative de voir l'équipe");
    expect(describeAudit({ action: "auth.login.failed", metadata: { reason: "bad_credentials" } })).toBe("Identifiants incorrects");
    expect(describeAudit({ action: "room.create", metadata: { number: "401", type: "STANDARD", floor: 1 } })).toBe("Chambre 401 · Standard · étage 1");
  });
  it("anciennes lignes sans numéro de chambre : toujours lisibles", () => {
    expect(describeAudit({ action: "room.state_change", metadata: { from: "LIBRE", to: "A_NETTOYER", origin: "manual" } })).toBe("de « Libre » à « À nettoyer »");
  });
  it("métadonnées absentes ou invalides : chaîne vide, sans erreur", () => {
    expect(describeAudit({ action: "room.update", metadata: null })).toBe("");
    expect(describeAudit({ action: "auth.logout", metadata: {} })).toBe("");
  });
});
