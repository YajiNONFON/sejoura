import { randomBytes } from "node:crypto";
import { getDb } from "@/shared/db";
import { getClock } from "@/shared/clock";
import { badRequest, conflict, forbidden, notFound } from "@/shared/errors";
import { getAuthProvider } from "@/shared/auth/provider";
import type { RequestMeta } from "@/shared/security/hash";
import { wouldLeaveNoDirector } from "../domain/roles";
import { addMemberDto, changeRoleDto, parseDto, revokeMemberDto } from "../dto";
import { accountRepository } from "../repositories/account.repository";
import { membershipRepository } from "../repositories/membership.repository";
import { platformAdminRepository } from "../repositories/platform-admin.repository";
import type { MemberSession, Session } from "../types";
import { recordAudit } from "./audit.service";
import { authorize } from "./session.service";

function asMember(session: Session): MemberSession {
  if (session.kind !== "MEMBER") throw forbidden();
  return session;
}

export async function listMembers(session: Session, meta?: RequestMeta) {
  await authorize(session, "members.list", meta);
  const s = asMember(session);
  const rows = await membershipRepository.listByOrganization(getDb(), s.organizationId);
  return rows.map((m) => ({
    id: m.id,
    userId: m.userId,
    fullName: m.account.fullName,
    email: maskEmail(m.account.email),
    role: m.role,
    status: m.status,
    accountStatus: m.account.status,
    isSelf: m.userId === s.userId,
    lastLoginAt: m.account.lastLoginAt,
  }));
}

export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 2)}${"•".repeat(Math.max(local.length - 2, 1))}@${domain}`;
}

/** Ajout d'un membre : l'établissement et l'auteur viennent de la session, jamais de la requête (CA-M1-4). */
export async function addMember(session: Session, input: unknown, meta?: RequestMeta) {
  await authorize(session, "members.add", meta);
  const s = asMember(session);
  const dto = parseDto(addMemberDto, input);
  const db = getDb();

  const existing = await accountRepository.findByEmail(db, dto.email);
  let userId = existing?.userId;
  let temporaryPassword: string | null = null;
  if (!userId) {
    // Pas de lien d'invitation : le Directeur reçoit un mot de passe provisoire, affiché une seule fois,
    // que la personne change dès sa première connexion (Paramètres). Il n'est ni enregistré ni journalisé.
    const candidate = randomBytes(12).toString("base64url");
    const provider = await getAuthProvider();
    const created = await provider.createUser(dto.email, candidate);
    userId = created.userId;
    temporaryPassword = created.created ? candidate : null;
  }
  const targetUserId = userId;

  try {
    return await db.$transaction(async (tx) => {
      if (!existing) await accountRepository.create(tx, { userId: targetUserId, email: dto.email, fullName: dto.fullName });
      else if (await platformAdminRepository.findByUserId(tx, targetUserId)) throw conflict("Ce compte est réservé à l'administration de la plateforme.");
      const current = await membershipRepository.findByOrganizationAndUser(tx, s.organizationId, targetUserId);
      let membership;
      if (current && current.status === "ACTIVE") throw conflict("Cette personne fait déjà partie de l'équipe.");
      if (current) membership = await membershipRepository.reactivate(tx, current.id, dto.role, getClock().now());
      else membership = await membershipRepository.create(tx, { organizationId: s.organizationId, userId: targetUserId, role: dto.role });
      await recordAudit(tx, { action: "member.add", session, entityType: "membership", entityId: membership.id, metadata: { role: dto.role }, meta });
      return { membershipId: membership.id, temporaryPassword };
    });
  } catch (e) {
    if (e instanceof Error && e.message.includes("dual_role")) throw conflict("Ce compte est réservé à l'administration de la plateforme.");
    throw e;
  }
}

export async function changeMemberRole(session: Session, input: unknown, meta?: RequestMeta) {
  await authorize(session, "members.changeRole", meta);
  const s = asMember(session);
  const dto = parseDto(changeRoleDto, input);
  return getDb().$transaction(async (tx) => {
    const directors = await membershipRepository.lockActiveDirectors(tx, s.organizationId);
    const target = await membershipRepository.findInOrganization(tx, s.organizationId, dto.membershipId);
    if (!target || target.status !== "ACTIVE") throw notFound();
    if (target.userId === s.userId) throw conflict("Vous ne pouvez pas modifier votre propre rôle.");
    if (target.role === dto.role) throw badRequest("Ce membre a déjà ce rôle.");
    if (wouldLeaveNoDirector({ activeDirectors: directors, targetIsActiveDirector: target.role === "DIRECTOR", targetStaysDirector: dto.role === "DIRECTOR" })) {
      throw conflict("Il doit rester au moins un Directeur actif.");
    }
    await membershipRepository.setRole(tx, target.id, dto.role, getClock().now());
    await recordAudit(tx, { action: "member.change_role", session, entityType: "membership", entityId: target.id, metadata: { from: target.role, to: dto.role }, meta });
    return { membershipId: target.id };
  });
}

export async function revokeMember(session: Session, input: unknown, meta?: RequestMeta) {
  await authorize(session, "members.revoke", meta);
  const s = asMember(session);
  const dto = parseDto(revokeMemberDto, input);
  return getDb().$transaction(async (tx) => {
    const directors = await membershipRepository.lockActiveDirectors(tx, s.organizationId);
    const target = await membershipRepository.findInOrganization(tx, s.organizationId, dto.membershipId);
    if (!target || target.status !== "ACTIVE") throw notFound();
    if (target.userId === s.userId) throw conflict("Vous ne pouvez pas retirer votre propre accès.");
    if (wouldLeaveNoDirector({ activeDirectors: directors, targetIsActiveDirector: target.role === "DIRECTOR", targetStaysDirector: false })) {
      throw conflict("Il doit rester au moins un Directeur actif.");
    }
    await membershipRepository.revoke(tx, target.id, getClock().now());
    await recordAudit(tx, { action: "member.revoke", session, entityType: "membership", entityId: target.id, metadata: { role: target.role }, meta });
    return { membershipId: target.id };
  });
}
