import { isAppError } from "../../src/shared/errors";

/** Renvoie le statut HTTP de l'erreur métier, ou "ok" si la promesse réussit. */
export async function statusOf(p: Promise<unknown>): Promise<number | "ok"> {
  try {
    await p;
    return "ok";
  } catch (e) {
    if (isAppError(e)) return e.status;
    throw e;
  }
}
