import type { Db } from "@/shared/db";
import { getDb } from "@/shared/db";
import type { RequestMeta } from "@/shared/security/hash";
import { sanitizeMetadata } from "../domain/audit-sanitize";
import { sessionRole, type AuditAction, type Session } from "../types";
import { auditRepository, type AuditEntry } from "../repositories/audit.repository";

const CATEGORY: Record<string, AuditEntry["category"]> = {
  auth: "AUTH",
  security: "SECURITY",
  member: "MEMBER",
  account: "MEMBER",
  organization: "ADMIN",
  admin: "ADMIN",
  platform_admin: "ADMIN",
  room: "ROOM",
};

export interface AuditInput {
  action: AuditAction;
  outcome?: AuditEntry["outcome"];
  session?: Session | null;
  organizationId?: string | null;
  entityType?: string;
  entityId?: string;
  reason?: string;
  targetOrganizationId?: string;
  metadata?: Record<string, unknown>;
  meta?: RequestMeta;
  actorKind?: AuditEntry["actorKind"];
  actorUserId?: string | null;
}

/** Écrit une ligne d'audit. À appeler avec la transaction de l'acte pour qu'ils réussissent ou échouent ensemble. */
export async function recordAudit(db: Db, input: AuditInput): Promise<void> {
  const prefix = input.action.split(".")[0] ?? "";
  const category = (input.action.startsWith("admin.") ? "ADMIN" : CATEGORY[prefix]) ?? "SECURITY";
  const s = input.session ?? null;
  await auditRepository.append(db, {
    organizationId: input.organizationId ?? (s?.kind === "MEMBER" ? s.organizationId : null),
    actorKind: input.actorKind ?? (s ? (s.kind === "MEMBER" ? "MEMBER" : "PLATFORM_ADMIN") : "ANONYMOUS"),
    actorUserId: input.actorUserId ?? s?.userId ?? null,
    actorRole: s ? sessionRole(s) : null,
    category,
    action: input.action,
    outcome: input.outcome ?? "SUCCESS",
    entityType: input.entityType ?? null,
    entityId: input.entityId ?? null,
    reason: input.reason ?? null,
    targetOrganizationId: input.targetOrganizationId ?? null,
    ipHash: input.meta?.ipHash ?? null,
    userAgent: input.meta?.userAgent ?? null,
    metadata: sanitizeMetadata(input.action, input.metadata),
  });
}

/** Écriture hors transaction métier (refus, échecs) : ne doit jamais faire échouer la requête. */
export async function recordAuditSafely(input: AuditInput): Promise<void> {
  try {
    await recordAudit(getDb(), input);
  } catch (e) {
    console.error("audit: écriture impossible", (e as Error).name);
  }
}
