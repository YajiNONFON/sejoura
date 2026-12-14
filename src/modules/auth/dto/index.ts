import { z } from "zod";
import { badRequest } from "@/shared/errors";

/** Valide une entrée avec un schéma strict : champ inconnu = 400. */
export function parseDto<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    if (!(key in fields)) fields[key] = issue.code === "unrecognized_keys" ? "Champ non autorisé." : issue.message;
  }
  throw badRequest("Données invalides.", fields);
}

const roleEnum = z.enum(["DIRECTOR", "RECEPTION", "HOUSEKEEPING"]);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Adresse e-mail invalide."));
const fullName = z.string().trim().min(1, "Le nom est obligatoire.").max(120, "120 caractères maximum.");
const reason = z.string().trim().min(10, "Le motif doit contenir au moins 10 caractères.").max(500, "500 caractères maximum.");

export const loginDto = z.strictObject({ email, password: z.string().min(1, "Mot de passe obligatoire.").max(200) });
export const addMemberDto = z.strictObject({ email, fullName, role: roleEnum });
export const changeRoleDto = z.strictObject({ membershipId: z.uuid(), role: roleEnum });
export const revokeMemberDto = z.strictObject({ membershipId: z.uuid() });
export const updateNameDto = z.strictObject({ fullName });
export const renameOrganizationDto = z.strictObject({ name: z.string().trim().min(1, "Le nom est obligatoire.").max(120) });
export const changePasswordDto = z.strictObject({ password: z.string().min(12, "12 caractères minimum.").max(200) });
export const suspendDto = z.strictObject({ id: z.uuid(), reason });

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue : aaaa-mm-jj.");
const auditBase = {
  actorUserId: z.uuid().optional(),
  action: z.string().trim().max(100).optional(),
  category: z.enum(["AUTH", "SECURITY", "ADMIN", "MEMBER", "ROOM", "RESERVATION", "STAY", "PAYMENT", "REVENUE", "EVENT"]).optional(),
  outcome: z.enum(["SUCCESS", "DENIED", "FAILED"]).optional(),
  from: isoDay.optional(),
  to: isoDay.optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
};
/** Journal d'un établissement : aucun identifiant d'établissement accepté (il vient de la session). */
export const orgAuditFilterDto = z.strictObject(auditBase);
/** Journal de la plateforme : l'établissement peut être filtré. */
export const platformAuditFilterDto = z.strictObject({ ...auditBase, organizationId: z.uuid().optional() });

export type OrgAuditFilter = z.output<typeof orgAuditFilterDto>;
export type PlatformAuditFilter = z.output<typeof platformAuditFilterDto>;
