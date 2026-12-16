export type Role = "DIRECTOR" | "RECEPTION" | "HOUSEKEEPING";
export type SessionRole = Role | "PLATFORM_ADMIN";

export interface MemberSession {
  kind: "MEMBER";
  userId: string;
  email: string;
  fullName: string;
  organizationId: string;
  organizationName: string;
  membershipId: string;
  role: Role;
}

export interface PlatformAdminSession {
  kind: "PLATFORM_ADMIN";
  userId: string;
  email: string;
  fullName: string;
}

export type Session = MemberSession | PlatformAdminSession;

export const sessionRole = (s: Session): SessionRole => (s.kind === "MEMBER" ? s.role : "PLATFORM_ADMIN");

declare const platformBrand: unique symbol;
/** Jeton que seul `requirePlatformAdmin` peut produire : preuve qu'on agit en tant qu'administrateur de plateforme. */
export type PlatformContext = { readonly [platformBrand]: true; readonly userId: string };

export type AuditAction =
  | "auth.login.success"
  | "auth.login.failed"
  | "auth.logout"
  | "auth.password.change"
  | "auth.signout_everywhere"
  | "security.access_denied"
  | "security.rate_limited"
  | "member.add"
  | "member.change_role"
  | "member.revoke"
  | "account.update_name"
  | "organization.rename"
  | "admin.organization.suspend"
  | "admin.organization.reactivate"
  | "admin.account.suspend"
  | "admin.account.reactivate"
  | "admin.audit.verify"
  | "platform_admin.create"
  | "room.create"
  | "room.update"
  | "room.rate_change"
  | "room.state_change";
