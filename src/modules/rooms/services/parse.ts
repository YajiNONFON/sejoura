import type { z } from "zod";
import { badRequest } from "@/shared/errors";

/** Même règle que le module auth : champ inconnu ou invalide = 400. */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    if (!(key in fields)) fields[key] = issue.code === "unrecognized_keys" ? "Champ non autorisé." : issue.message;
  }
  throw badRequest("Données invalides.", fields);
}
