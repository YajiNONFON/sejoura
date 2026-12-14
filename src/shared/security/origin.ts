import { forbidden } from "@/shared/errors";

/**
 * Protection CSRF des mutations : l'origine de la requête doit être celle de l'application.
 * Une requête sans en-tête Origin n'est acceptée que si elle ne vient pas d'un autre site.
 */
export function assertSameOrigin(headers: Headers): void {
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  const origin = headers.get("origin");
  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw forbidden("Requête refusée.");
    }
    if (!host || originHost !== host) throw forbidden("Requête refusée.");
    return;
  }
  const site = headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw forbidden("Requête refusée.");
}
