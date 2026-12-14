import { getDb, type Db } from "@/shared/db";
import { forbidden, unauthenticated } from "@/shared/errors";
import { getAuthProvider, type AuthUser } from "@/shared/auth/provider";
import type { RequestMeta } from "@/shared/security/hash";
import { DENY_MESSAGES, evaluateAccess, type DenyReason } from "../domain/access";
import { can, type Action } from "../domain/permissions";
import { sessionRole, type MemberSession, type PlatformAdminSession, type PlatformContext, type Session } from "../types";
import { accountRepository } from "../repositories/account.repository";
import { membershipRepository } from "../repositories/membership.repository";
import { platformAdminRepository } from "../repositories/platform-admin.repository";
import { recordAuditSafely } from "./audit.service";

/**
 * Construit la session à partir de la base : compte, statut, appartenance, rôle.
 * Le rôle n'est jamais lu dans le jeton ; il est relu à chaque requête (CA-M1-3).
 */
export async function resolveSession(user: AuthUser, meta?: RequestMeta, db: Db = getDb()): Promise<Session> {
  const account = await accountRepository.findByUserId(db, user.userId);
  const admin = account ? await platformAdminRepository.findByUserId(db, user.userId) : null;
  const memberships = account && !admin ? await membershipRepository.findActiveByUserId(db, user.userId) : [];
  const first = memberships[0] ?? null;

  const decision = evaluateAccess({
    account: account ? { status: account.status } : null,
    admin: admin ? { status: admin.status } : null,
    membership: first ? { organizationStatus: first.organization.status } : null,
  });

  if (!decision.ok) {
    await recordAuditSafely({
      action: "security.access_denied",
      outcome: "DENIED",
      actorKind: "MEMBER",
      actorUserId: user.userId,
      organizationId: first?.organizationId ?? null,
      metadata: { reason: decision.reason },
      meta,
    });
    throw denied(decision.reason);
  }

  if (decision.as === "PLATFORM_ADMIN" && account) {
    const s: PlatformAdminSession = { kind: "PLATFORM_ADMIN", userId: user.userId, email: account.email, fullName: account.fullName };
    return s;
  }
  if (account && first) {
    const s: MemberSession = {
      kind: "MEMBER",
      userId: user.userId,
      email: account.email,
      fullName: account.fullName,
      organizationId: first.organizationId,
      organizationName: first.organization.name,
      membershipId: first.id,
      role: first.role,
    };
    return s;
  }
  throw denied("NO_MEMBERSHIP");
}

function denied(reason: DenyReason) {
  const e = forbidden(DENY_MESSAGES[reason]);
  return Object.assign(e, { reason });
}

/** Session de la requête courante : 401 sans session valide. */
export async function requireSession(meta?: RequestMeta): Promise<Session> {
  const provider = await getAuthProvider();
  const user = await provider.getUser();
  if (!user) throw unauthenticated();
  return resolveSession(user, meta);
}

/** Contrôle une action : 403 et événement `security.access_denied` si le rôle n'a pas le droit. */
export async function authorize(session: Session, action: Action, meta?: RequestMeta): Promise<void> {
  if (can(sessionRole(session), action)) return;
  await recordAuditSafely({
    action: "security.access_denied",
    outcome: "DENIED",
    session,
    metadata: { action },
    meta,
  });
  throw forbidden();
}

/** Seul producteur du jeton de plateforme (SEC-A1, SEC-A11). */
export async function requirePlatformAdmin(session: Session, meta?: RequestMeta): Promise<PlatformContext> {
  if (session.kind !== "PLATFORM_ADMIN") {
    await authorize(session, "platform.audit.read", meta); // lève 403 et journalise le refus
    throw forbidden();
  }
  const db = getDb();
  const [admin, account] = await Promise.all([
    platformAdminRepository.findByUserId(db, session.userId),
    accountRepository.findByUserId(db, session.userId),
  ]);
  if (!admin || admin.status !== "ACTIVE" || !account || account.status !== "ACTIVE") throw forbidden();
  return { userId: session.userId } as PlatformContext;
}
