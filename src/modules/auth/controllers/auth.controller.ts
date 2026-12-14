import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { assertSameOrigin } from "@/shared/security/origin";
import { requestMetaFromHeaders } from "@/shared/security/hash";
import { isAppError } from "@/shared/errors";
import {
  changePassword,
  login,
  logout,
  signOutEverywhere,
} from "../services/auth.service";
import { mutationContext, readContext } from "./context";
import { toResult, type ActionResult } from "./result";

//const formToObject = (fd: FormData) => Object.fromEntries(fd.entries());

const formToObject = (fd: FormData) =>
  Object.fromEntries(
    Array.from(fd.entries()).filter(([key]) => !key.startsWith("$ACTION")),
  );

export async function loginController(
  formData: FormData,
): Promise<ActionResult> {
  const result = await toResult(async () => {
    const h = await headers();
    assertSameOrigin(h);
    const session = await login(
      formToObject(formData),
      requestMetaFromHeaders(h),
    );
    return session.kind;
  });
  if (!result.ok) return result;
  redirect(result.data === "PLATFORM_ADMIN" ? "/admin" : "/");
}

export async function logoutController(): Promise<void> {
  try {
    const { session, meta } = await mutationContext();
    await logout(session, meta);
  } catch (e) {
    if (!isAppError(e)) throw e;
  }
  redirect("/login");
}

export async function signOutEverywhereController(): Promise<void> {
  try {
    const { session, meta } = await mutationContext();
    await signOutEverywhere(session, meta);
  } catch (e) {
    if (!isAppError(e)) throw e;
  }
  redirect("/login");
}

export async function changePasswordController(
  formData: FormData,
): Promise<ActionResult> {
  return toResult(async () => {
    const { session, meta } = await mutationContext();
    await changePassword(
      session,
      { password: formData.get("password") ?? "" },
      meta,
    );
    return null;
  });
}

/** Session pour les pages : 401 vers /login, 403 vers la page d'accès refusé. */
export async function currentSessionOrRedirect() {
  try {
    return (await readContext()).session;
  } catch (e) {
    if (isAppError(e) && e.code === "UNAUTHENTICATED") redirect("/login");
    if (isAppError(e) && e.code === "FORBIDDEN")
      redirect(
        `/acces-refuse?r=${"reason" in e ? String((e as { reason?: unknown }).reason) : "NO_ACCOUNT"}`,
      );
    throw e;
  }
}
