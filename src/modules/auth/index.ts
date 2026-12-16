// Interface publique du module auth : les autres modules n'importent que ce fichier.
export type { Session, MemberSession, PlatformAdminSession, PlatformContext, Role, SessionRole } from "./types";
export { sessionRole } from "./types";
export { ROLE_LABELS, ROLES } from "./domain/roles";
export { can, ACTIONS, ALL_SESSION_ROLES, PERMISSIONS, type Action } from "./domain/permissions";
export { requireSession, requirePlatformAdmin, authorize, resolveSession } from "./services/session.service";
export { recordAudit, recordAuditSafely } from "./services/audit.service";
export { listOrganizationAudit, listPlatformAudit } from "./services/audit-query.service";
export { login, logout, signOutEverywhere, changePassword } from "./services/auth.service";
export { listMembers, addMember, changeMemberRole, revokeMember } from "./services/members.service";
export { updateOwnName, renameOrganization } from "./services/settings.service";
export { suspendOrganization, reactivateOrganization, suspendAccount, reactivateAccount, verifyAuditIntegrity } from "./services/platform.service";

// Contrôleurs : seuls points d'entrée utilisés par les pages et actions de src/app.
export { loginController, logoutController, signOutEverywhereController, changePasswordController, currentSessionOrRedirect } from "./controllers/auth.controller";
export { teamPageController, addMemberController, changeRoleController, revokeMemberController } from "./controllers/team.controller";
export { settingsPageController, updateNameController, renameOrganizationController } from "./controllers/settings.controller";
export type { ActionResult } from "./controllers/result";
export { DENY_MESSAGES, type DenyReason } from "./domain/access";

// Aides pour les contrôleurs des autres modules (contexte de session, contrôle d'origine, garde de page).
export { mutationContext, readContext, pageGuard } from "./controllers/context";
export { toResult } from "./controllers/result";

export { parseRole } from "./domain/roles";
export { ACTION_LABELS, CATEGORY_LABELS, PERMISSION_LABELS, actionLabel, describeAudit } from "./domain/audit-labels";
