export type DenyReason =
  | "NO_ACCOUNT"
  | "ACCOUNT_SUSPENDED"
  | "NO_MEMBERSHIP"
  | "ORGANIZATION_SUSPENDED"
  | "ADMIN_SUSPENDED"
  | "ROLE";

export const DENY_MESSAGES: Record<DenyReason, string> = {
  NO_ACCOUNT: "Accès refusé. Contactez l'administration.",
  ACCOUNT_SUSPENDED: "Accès suspendu. Contactez l'administration.",
  NO_MEMBERSHIP: "Accès refusé. Contactez le Directeur de votre établissement.",
  ORGANIZATION_SUSPENDED: "Établissement suspendu. Contactez l'administration.",
  ADMIN_SUSPENDED: "Accès suspendu. Contactez l'administration.",
  ROLE: "Vous n'avez pas le droit d'accéder à cette page.",
};

export interface AccessInput {
  account: { status: "ACTIVE" | "SUSPENDED" } | null;
  admin: { status: "ACTIVE" | "SUSPENDED" } | null;
  membership: { organizationStatus: "ACTIVE" | "SUSPENDED" } | null;
}

export type AccessDecision =
  | { ok: true; as: "PLATFORM_ADMIN" | "MEMBER" }
  | { ok: false; reason: DenyReason };

/** Règle d'accès : compte actif, puis (administrateur actif) ou (membre actif d'un établissement actif). */
export function evaluateAccess(input: AccessInput): AccessDecision {
  if (!input.account) return { ok: false, reason: "NO_ACCOUNT" };
  if (input.account.status === "SUSPENDED") return { ok: false, reason: "ACCOUNT_SUSPENDED" };
  if (input.admin) {
    return input.admin.status === "ACTIVE" ? { ok: true, as: "PLATFORM_ADMIN" } : { ok: false, reason: "ADMIN_SUSPENDED" };
  }
  if (!input.membership) return { ok: false, reason: "NO_MEMBERSHIP" };
  if (input.membership.organizationStatus === "SUSPENDED") return { ok: false, reason: "ORGANIZATION_SUSPENDED" };
  return { ok: true, as: "MEMBER" };
}
