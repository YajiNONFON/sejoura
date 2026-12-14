import type { Db } from "@/shared/db";
import type { Prisma } from "@/generated/prisma/client";
import type { SafeMetadata } from "../domain/audit-sanitize";

export interface AuditEntry {
  organizationId: string | null;
  actorKind: "MEMBER" | "PLATFORM_ADMIN" | "SYSTEM" | "ANONYMOUS";
  actorUserId: string | null;
  actorRole: string | null;
  category: "AUTH" | "SECURITY" | "ADMIN" | "MEMBER" | "ROOM" | "RESERVATION" | "STAY" | "PAYMENT" | "REVENUE" | "EVENT";
  action: string;
  outcome: "SUCCESS" | "DENIED" | "FAILED";
  entityType: string | null;
  entityId: string | null;
  reason: string | null;
  targetOrganizationId: string | null;
  ipHash: string | null;
  userAgent: string | null;
  metadata: SafeMetadata;
}

export interface AuditQuery {
  organizationId?: string | undefined;
  actorUserId?: string | undefined;
  action?: string | undefined;
  category?: AuditEntry["category"] | undefined;
  outcome?: AuditEntry["outcome"] | undefined;
  fromUtc?: Date | undefined;
  toUtcExclusive?: Date | undefined;
  /** Pour le journal d'un établissement : inclut aussi les interventions de l'administration qui le visent. */
  includeTargetedAdmin?: boolean | undefined;
  page: number;
}

export const AUDIT_PAGE_SIZE = 25;

export const auditRepository = {
  /** Seul chemin d'écriture : la fonction SQL chaîne les hachages sous verrou. */
  async append(db: Db, e: AuditEntry): Promise<void> {
    await db.$queryRaw`SELECT audit_append(
      ${e.organizationId}::uuid, ${e.actorKind}::actor_kind, ${e.actorUserId}::uuid, ${e.actorRole}::text,
      ${e.category}::audit_category, ${e.action}::text, ${e.outcome}::audit_outcome, ${e.entityType}::text,
      ${e.entityId}::uuid, ${e.reason}::text, ${e.targetOrganizationId}::uuid, ${e.ipHash}::text,
      ${e.userAgent}::text, ${JSON.stringify(e.metadata)}::jsonb)`;
  },

  async list(db: Db, q: AuditQuery) {
    const and: Prisma.AuditLogWhereInput[] = [];
    if (q.organizationId) {
      and.push(
        q.includeTargetedAdmin
          ? { OR: [{ organizationId: q.organizationId }, { targetOrganizationId: q.organizationId }] }
          : { organizationId: q.organizationId },
      );
    }
    if (q.actorUserId) and.push({ actorUserId: q.actorUserId });
    if (q.action) and.push({ action: { contains: q.action } });
    if (q.category) and.push({ category: q.category });
    if (q.outcome) and.push({ outcome: q.outcome });
    if (q.fromUtc || q.toUtcExclusive) {
      and.push({ createdAt: { ...(q.fromUtc ? { gte: q.fromUtc } : {}), ...(q.toUtcExclusive ? { lt: q.toUtcExclusive } : {}) } });
    }
    const where: Prisma.AuditLogWhereInput = and.length ? { AND: and } : {};
    const [total, rows] = await Promise.all([
      db.auditLog.count({ where }),
      db.auditLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { seq: "desc" }],
        skip: (q.page - 1) * AUDIT_PAGE_SIZE,
        take: AUDIT_PAGE_SIZE,
      }),
    ]);
    return { total, rows, pageSize: AUDIT_PAGE_SIZE };
  },

  /** Première ligne en défaut de la chaîne, ou null si elle est intègre. */
  async verify(db: Db, organizationId: string | null): Promise<bigint | null> {
    const rows = await db.$queryRaw<{ v: bigint | null }[]>`SELECT audit_verify(${organizationId}::uuid) AS v`;
    return rows[0]?.v ?? null;
  },
};
