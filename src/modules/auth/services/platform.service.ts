import { getDb } from "@/shared/db";
import { getClock } from "@/shared/clock";
import { conflict, notFound } from "@/shared/errors";
import type { RequestMeta } from "@/shared/security/hash";
import { parseDto, suspendDto } from "../dto";
import { accountRepository } from "../repositories/account.repository";
import { auditRepository } from "../repositories/audit.repository";
import { organizationRepository } from "../repositories/organization.repository";
import { platformAdminRepository } from "../repositories/platform-admin.repository";
import type { PlatformContext, Session } from "../types";
import { recordAudit } from "./audit.service";
import { authorize, requirePlatformAdmin } from "./session.service";
import { z } from "zod";

/** Interventions de l'administrateur : motif obligatoire, journal dans la même transaction (SEC-A3). */
async function gate(session: Session, action: Parameters<typeof authorize>[1], meta?: RequestMeta): Promise<PlatformContext> {
  await authorize(session, action, meta);
  return requirePlatformAdmin(session, meta);
}

export async function suspendOrganization(session: Session, input: unknown, meta?: RequestMeta) {
  await gate(session, "platform.organization.suspend", meta);
  const dto = parseDto(suspendDto, input);
  return getDb().$transaction(async (tx) => {
    const org = await organizationRepository.findById(tx, dto.id);
    if (!org) throw notFound();
    if (org.status === "SUSPENDED") throw conflict("Cet établissement est déjà suspendu.");
    await organizationRepository.setStatus(tx, org.id, "SUSPENDED", dto.reason, getClock().now());
    await recordAudit(tx, { action: "admin.organization.suspend", session, organizationId: null, targetOrganizationId: org.id, entityType: "organization", entityId: org.id, reason: dto.reason, meta });
  });
}

export async function reactivateOrganization(session: Session, input: unknown, meta?: RequestMeta) {
  await gate(session, "platform.organization.reactivate", meta);
  const dto = parseDto(suspendDto, input);
  return getDb().$transaction(async (tx) => {
    const org = await organizationRepository.findById(tx, dto.id);
    if (!org) throw notFound();
    if (org.status === "ACTIVE") throw conflict("Cet établissement est déjà actif.");
    await organizationRepository.setStatus(tx, org.id, "ACTIVE", null, getClock().now());
    await recordAudit(tx, { action: "admin.organization.reactivate", session, organizationId: null, targetOrganizationId: org.id, entityType: "organization", entityId: org.id, reason: dto.reason, meta });
  });
}

export async function suspendAccount(session: Session, input: unknown, meta?: RequestMeta) {
  await gate(session, "platform.account.suspend", meta);
  const dto = parseDto(suspendDto, input);
  return getDb().$transaction(async (tx) => {
    const account = await accountRepository.findByUserId(tx, dto.id);
    if (!account) throw notFound();
    if (account.userId === session.userId) throw conflict("Vous ne pouvez pas suspendre votre propre compte.");
    if (account.status === "SUSPENDED") throw conflict("Ce compte est déjà suspendu.");
    const target = await platformAdminRepository.findByUserId(tx, account.userId);
    if (target?.status === "ACTIVE") {
      const activeAdmins = await platformAdminRepository.countActiveForUpdate(tx);
      if (activeAdmins <= 1) throw conflict("Impossible de suspendre le dernier administrateur actif.");
    }
    await accountRepository.setStatus(tx, account.userId, "SUSPENDED", dto.reason, getClock().now());
    await recordAudit(tx, { action: "admin.account.suspend", session, organizationId: null, entityType: "account", entityId: account.id, reason: dto.reason, meta });
  });
}

export async function reactivateAccount(session: Session, input: unknown, meta?: RequestMeta) {
  await gate(session, "platform.account.reactivate", meta);
  const dto = parseDto(suspendDto, input);
  return getDb().$transaction(async (tx) => {
    const account = await accountRepository.findByUserId(tx, dto.id);
    if (!account) throw notFound();
    if (account.status === "ACTIVE") throw conflict("Ce compte est déjà actif.");
    await accountRepository.setStatus(tx, account.userId, "ACTIVE", null, getClock().now());
    await recordAudit(tx, { action: "admin.account.reactivate", session, organizationId: null, entityType: "account", entityId: account.id, reason: dto.reason, meta });
  });
}

const verifyDto = z.strictObject({ organizationId: z.uuid().optional() });

/** Vérifie la chaîne de hachage d'un établissement (ou de la plateforme). L'action est elle-même journalisée. */
export async function verifyAuditIntegrity(session: Session, input: unknown, meta?: RequestMeta) {
  await gate(session, "platform.audit.verify", meta);
  const dto = parseDto(verifyDto, input);
  const db = getDb();
  const firstBad = await auditRepository.verify(db, dto.organizationId ?? null);
  await recordAudit(db, {
    action: "admin.audit.verify",
    session,
    organizationId: null,
    targetOrganizationId: dto.organizationId,
    metadata: { firstBadSeq: firstBad === null ? null : Number(firstBad), scope: dto.organizationId ? "organization" : "platform" },
    outcome: firstBad === null ? "SUCCESS" : "FAILED",
    meta,
  });
  return { intact: firstBad === null, firstBadSeq: firstBad === null ? null : Number(firstBad) };
}
