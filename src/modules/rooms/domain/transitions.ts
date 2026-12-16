import type { RoomState } from "../types";

type ManualRole = "DIRECTOR" | "RECEPTION" | "HOUSEKEEPING";
export type TransitionOrigin = "manual" | "stay";
export type TransitionVerdict = { ok: true } | { ok: false; reason: "INVALID" | "FORBIDDEN" };

interface Rule {
  to: RoomState;
  /** `stay` : uniquement par une arrivée ou un départ (module stays). `manual` : par une personne. */
  origin: TransitionOrigin;
  roles?: readonly ManualRole[];
  label?: string;
}

/**
 * Cycle d'une chambre (docs/permissions.md) :
 * libre → occupée (arrivée) → à nettoyer (départ) → libre (Ménage) ; maintenance : Directeur seul.
 */
const RULES: Record<RoomState, readonly Rule[]> = {
  LIBRE: [
    { to: "OCCUPEE", origin: "stay" },
    { to: "A_NETTOYER", origin: "manual", roles: ["HOUSEKEEPING", "DIRECTOR"], label: "Marquer à nettoyer" },
    { to: "MAINTENANCE", origin: "manual", roles: ["DIRECTOR"], label: "Mettre en maintenance" },
  ],
  OCCUPEE: [{ to: "A_NETTOYER", origin: "stay" }],
  A_NETTOYER: [
    { to: "LIBRE", origin: "manual", roles: ["HOUSEKEEPING", "DIRECTOR"], label: "Marquer propre" },
    { to: "MAINTENANCE", origin: "manual", roles: ["DIRECTOR"], label: "Mettre en maintenance" },
  ],
  MAINTENANCE: [{ to: "LIBRE", origin: "manual", roles: ["DIRECTOR"], label: "Remettre en service" }],
};

export function checkTransition(from: RoomState, to: RoomState, origin: TransitionOrigin, role?: ManualRole): TransitionVerdict {
  const rule = RULES[from].find((r) => r.to === to);
  if (!rule || rule.origin !== origin) return { ok: false, reason: "INVALID" };
  if (origin === "manual" && (!role || !rule.roles?.includes(role))) return { ok: false, reason: "FORBIDDEN" };
  return { ok: true };
}

/** Actions manuelles proposées à un rôle pour une chambre dans un état donné (pour l'écran). */
export function manualActionsFor(state: RoomState, role: ManualRole): Array<{ to: RoomState; label: string }> {
  return RULES[state].filter((r) => r.origin === "manual" && r.roles?.includes(role)).map((r) => ({ to: r.to, label: r.label ?? r.to }));
}

export const ALL_TRANSITIONS = (Object.entries(RULES) as Array<[RoomState, readonly Rule[]]>).flatMap(([from, rules]) =>
  rules.map((r) => ({ from, to: r.to, origin: r.origin, roles: r.roles ?? [] })),
);
