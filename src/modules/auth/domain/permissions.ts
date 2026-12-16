import type { SessionRole } from "../types";

/**
 * Matrice des permissions de M1 (miroir de docs/permissions.md).
 * Refus par défaut : toute action absente de ce tableau est refusée.
 */
export const PERMISSIONS = {
  "members.list": ["DIRECTOR"],
  "members.add": ["DIRECTOR"],
  "members.changeRole": ["DIRECTOR"],
  "members.revoke": ["DIRECTOR"],
  "audit.readOrganization": ["DIRECTOR"],
  "organization.rename": ["DIRECTOR"],
  "account.updateOwn": ["DIRECTOR", "RECEPTION", "HOUSEKEEPING", "PLATFORM_ADMIN"],
  "account.changePassword": ["DIRECTOR", "RECEPTION", "HOUSEKEEPING", "PLATFORM_ADMIN"],
  "rooms.list": ["DIRECTOR", "RECEPTION", "HOUSEKEEPING"],
  "rooms.viewRate": ["DIRECTOR", "RECEPTION"],
  "rooms.availability": ["DIRECTOR", "RECEPTION"],
  "rooms.create": ["DIRECTOR"],
  "rooms.update": ["DIRECTOR"],
  "rooms.changeRate": ["DIRECTOR"],
  "rooms.changeState": ["DIRECTOR", "HOUSEKEEPING"],
  "platform.organization.suspend": ["PLATFORM_ADMIN"],
  "platform.organization.reactivate": ["PLATFORM_ADMIN"],
  "platform.account.suspend": ["PLATFORM_ADMIN"],
  "platform.account.reactivate": ["PLATFORM_ADMIN"],
  "platform.audit.read": ["PLATFORM_ADMIN"],
  "platform.audit.verify": ["PLATFORM_ADMIN"],
} as const satisfies Record<string, readonly SessionRole[]>;

export type Action = keyof typeof PERMISSIONS;
export const ACTIONS = Object.keys(PERMISSIONS) as Action[];
export const ALL_SESSION_ROLES: readonly SessionRole[] = ["DIRECTOR", "RECEPTION", "HOUSEKEEPING", "PLATFORM_ADMIN"];

export function can(role: SessionRole, action: Action): boolean {
  return (PERMISSIONS[action] as readonly SessionRole[]).includes(role);
}
