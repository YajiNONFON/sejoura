import { getDb } from "@/shared/db";
import { getClock } from "@/shared/clock";
import { badRequest, forbidden, rateLimited } from "@/shared/errors";
import { getAuthProvider } from "@/shared/auth/provider";
import { hmacHex, type RequestMeta } from "@/shared/security/hash";
import { LOGIN_LIMIT_PER_EMAIL, LOGIN_LIMIT_PER_IP, LOGIN_WINDOW_SECONDS } from "../domain/rate-limit";
import { changePasswordDto, loginDto, parseDto } from "../dto";
import { accountRepository } from "../repositories/account.repository";
import { rateLimitRepository } from "../repositories/rate-limit.repository";
import { authorize, resolveSession } from "./session.service";
import { recordAudit, recordAuditSafely } from "./audit.service";
import type { Session } from "../types";

const GENERIC_LOGIN_ERROR = "Identifiants incorrects.";

/**
 * Connexion. Message identique que le compte existe ou non (pas d'énumération de comptes),
 * débit limité par IP et par e-mail (SEC-08), toute tentative est journalisée (CA-M1-6).
 */
export async function login(input: unknown, meta: RequestMeta): Promise<Session> {
  const { email, password } = parseDto(loginDto, input);
  const db = getDb();
  const emailHash = hmacHex(email);

  const perEmail = await rateLimitRepository.hit(db, `login:email:${emailHash}`, LOGIN_WINDOW_SECONDS);
  const perIp = meta.ipHash ? await rateLimitRepository.hit(db, `login:ip:${meta.ipHash}`, LOGIN_WINDOW_SECONDS) : 0;
  if (perEmail > LOGIN_LIMIT_PER_EMAIL || perIp > LOGIN_LIMIT_PER_IP) {
    if (perEmail === LOGIN_LIMIT_PER_EMAIL + 1 || perIp === LOGIN_LIMIT_PER_IP + 1) {
      await recordAuditSafely({
        action: "security.rate_limited",
        outcome: "DENIED",
        actorKind: "ANONYMOUS",
        metadata: { scope: "login" },
        meta,
      });
    }
    throw rateLimited();
  }

  const provider = await getAuthProvider();
  const user = await provider.signIn(email, password);
  if (!user) {
    await recordAuditSafely({
      action: "auth.login.failed",
      outcome: "FAILED",
      actorKind: "ANONYMOUS",
      metadata: { reason: "bad_credentials" },
      meta,
    });
    throw forbidden(GENERIC_LOGIN_ERROR);
  }

  let session: Session;
  try {
    session = await resolveSession(user, meta);
  } catch (e) {
    await provider.signOut("local");
    await recordAuditSafely({ action: "auth.login.failed", outcome: "DENIED", actorKind: "MEMBER", actorUserId: user.userId, metadata: { reason: "access_refused" }, meta });
    throw e;
  }

  await db.$transaction(async (tx) => {
    await accountRepository.touchLastLogin(tx, user.userId, getClock().now());
    await recordAudit(tx, { action: "auth.login.success", session, meta });
  });
  return session;
}

export async function logout(session: Session, meta?: RequestMeta): Promise<void> {
  const provider = await getAuthProvider();
  await recordAudit(getDb(), { action: "auth.logout", session, meta });
  await provider.signOut("local");
}

export async function signOutEverywhere(session: Session, meta?: RequestMeta): Promise<void> {
  const provider = await getAuthProvider();
  await recordAudit(getDb(), { action: "auth.signout_everywhere", session, meta });
  await provider.signOut("global");
}

export async function changePassword(session: Session, input: unknown, meta?: RequestMeta): Promise<void> {
  await authorize(session, "account.changePassword", meta);
  const { password } = parseDto(changePasswordDto, input);
  const provider = await getAuthProvider();
  const ok = await provider.updatePassword(password);
  if (!ok) throw badRequest("Mot de passe refusé. Choisissez-en un plus solide.");
  await recordAudit(getDb(), { action: "auth.password.change", session, meta });
}
