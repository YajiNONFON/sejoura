import { getDb } from "@/shared/db";
import { badRequest } from "@/shared/errors";
import type { RequestMeta } from "@/shared/security/hash";
import { orgAuditFilterDto, parseDto, platformAuditFilterDto, type OrgAuditFilter, type PlatformAuditFilter } from "../dto";
import { auditRepository, type AuditQuery } from "../repositories/audit.repository";
import type { PlatformContext, Session } from "../types";
import { authorize } from "./session.service";

function dayStartUtc(day: string): Date {
  // Les jours du filtre sont des jours locaux de l'hôtel (UTC+1, sans heure d'été).
  const d = new Date(`${day}T00:00:00+01:00`);
  if (Number.isNaN(d.getTime())) throw badRequest("Date invalide.");
  return d;
}

function toQuery(f: OrgAuditFilter | PlatformAuditFilter, organizationId: string | undefined, includeTargetedAdmin: boolean): AuditQuery {
  const fromUtc = f.from ? dayStartUtc(f.from) : undefined;
  const toUtcExclusive = f.to ? new Date(dayStartUtc(f.to).getTime() + 24 * 3600 * 1000) : undefined;
  if (fromUtc && toUtcExclusive && fromUtc >= toUtcExclusive) throw badRequest("La période est inversée.", { from: "Date de début après la date de fin." });
  return {
    organizationId,
    actorUserId: f.actorUserId,
    action: f.action || undefined,
    category: f.category,
    outcome: f.outcome,
    fromUtc,
    toUtcExclusive,
    includeTargetedAdmin,
    page: f.page,
  };
}

/** Journal de l'hôtel du Directeur (CA-M1-9). L'établissement vient toujours de la session. */
export async function listOrganizationAudit(session: Session, input: unknown, meta?: RequestMeta) {
  await authorize(session, "audit.readOrganization", meta);
  if (session.kind !== "MEMBER") throw badRequest();
  const filter = parseDto(orgAuditFilterDto, input);
  return auditRepository.list(getDb(), toQuery(filter, session.organizationId, true));
}

/** Journal de toute la plateforme (administrateur seulement). */
export async function listPlatformAudit(ctx: PlatformContext, input: unknown) {
  const filter = parseDto(platformAuditFilterDto, input);
  void ctx;
  return auditRepository.list(getDb(), toQuery(filter, filter.organizationId, false));
}

