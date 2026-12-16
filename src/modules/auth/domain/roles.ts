import type { Role } from "../types";

export const ROLES: readonly Role[] = ["DIRECTOR", "RECEPTION", "HOUSEKEEPING"];

export const ROLE_LABELS: Record<Role | "PLATFORM_ADMIN", string> = {
  DIRECTOR: "Directeur",
  RECEPTION: "Réception",
  HOUSEKEEPING: "Ménage",
  PLATFORM_ADMIN: "Administrateur de la plateforme",
};

export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);

/** Au moins un Directeur actif doit toujours rester dans l'établissement. */
export function wouldLeaveNoDirector(params: {
  activeDirectors: number;
  targetIsActiveDirector: boolean;
  targetStaysDirector: boolean;
}): boolean {
  if (!params.targetIsActiveDirector || params.targetStaysDirector) return false;
  return params.activeDirectors - 1 < 1;
}

/** Rôle d'hôtel à partir du rôle de session ; l'administrateur de plateforme n'est jamais un rôle d'hôtel. */
export function parseRole(role: string): Role | undefined {
  return isRole(role) ? role : undefined;
}
