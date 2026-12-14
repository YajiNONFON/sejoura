import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAppError } from "@/shared/errors";
import { assertSameOrigin } from "@/shared/security/origin";
import { requestMetaFromHeaders, type RequestMeta } from "@/shared/security/hash";
import { requireSession } from "../services/session.service";
import type { Session } from "../types";

/** Contexte d'une mutation : contrôle CSRF puis session ; renvoie aussi les métadonnées de requête pour l'audit. */
export async function mutationContext(): Promise<{ session: Session; meta: RequestMeta }> {
  const h = await headers();
  assertSameOrigin(h);
  const meta = requestMetaFromHeaders(h);
  const session = await requireSession(meta);
  return { session, meta };
}

export async function readContext(): Promise<{ session: Session; meta: RequestMeta }> {
  const h = await headers();
  const meta = requestMetaFromHeaders(h);
  return { session: await requireSession(meta), meta };
}

/** Garde de page : 401 vers /login, 403 vers la page d'accès refusé (jamais une page d'erreur 500). */
export async function pageGuard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (isAppError(e) && e.code === "UNAUTHENTICATED") redirect("/login");
    if (isAppError(e) && e.code === "FORBIDDEN") redirect(`/acces-refuse?r=${"reason" in e ? String((e as { reason?: unknown }).reason) : "ROLE"}`);
    throw e;
  }
}
