import { getDb } from "@/shared/db";
import { getClock } from "@/shared/clock";
import type { RequestMeta } from "@/shared/security/hash";
import { forbidden } from "@/shared/errors";
import { parseDto, renameOrganizationDto, updateNameDto } from "../dto";
import { accountRepository } from "../repositories/account.repository";
import { organizationRepository } from "../repositories/organization.repository";
import type { Session } from "../types";
import { recordAudit } from "./audit.service";
import { authorize } from "./session.service";

/** Chacun ne modifie que son propre nom : l'identité vient de la session (SEC-04). */
export async function updateOwnName(session: Session, input: unknown, meta?: RequestMeta) {
  await authorize(session, "account.updateOwn", meta);
  const dto = parseDto(updateNameDto, input);
  await getDb().$transaction(async (tx) => {
    await accountRepository.updateName(tx, session.userId, dto.fullName);
    await recordAudit(tx, { action: "account.update_name", session, entityType: "account", meta });
  });
}

/** Seul le Directeur renomme son établissement ; l'identifiant vient de la session. */
export async function renameOrganization(session: Session, input: unknown, meta?: RequestMeta) {
  await authorize(session, "organization.rename", meta);
  if (session.kind !== "MEMBER") throw forbidden();
  const dto = parseDto(renameOrganizationDto, input);
  await getDb().$transaction(async (tx) => {
    await organizationRepository.rename(tx, session.organizationId, dto.name, getClock().now());
    await recordAudit(tx, { action: "organization.rename", session, entityType: "organization", entityId: session.organizationId, meta });
  });
}
