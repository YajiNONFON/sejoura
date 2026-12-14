import { isAppError } from "@/shared/errors";

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string; fields?: Record<string, string> };

/** Traduit une erreur métier en réponse de formulaire. Les erreurs inattendues ne laissent filtrer aucun détail. */
export async function toResult<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (isAppError(e)) return { ok: false, error: e.message, ...(e.fields ? { fields: e.fields } : {}) };
    // Next.js utilise des erreurs spéciales pour redirect() : on les laisse passer.
    if (e instanceof Error && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_")) throw e;
    console.error("erreur inattendue", e instanceof Error ? e.name : "inconnue");
    return { ok: false, error: "Une erreur est survenue. Réessayez." };
  }
}
