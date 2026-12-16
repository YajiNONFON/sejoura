import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { cleanUrl } from "../../scripts/lib/db-admin";
import type { Role, Session, MemberSession, PlatformAdminSession } from "../../src/modules/auth";
import { provider } from "./integration";
import { TEST_ADMIN_URL } from "./env";

/** Exécute du SQL avec le rôle propriétaire (préparation et altérations volontaires des tests). */
export async function admin<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = new Client({ connectionString: cleanUrl(TEST_ADMIN_URL) });
  await c.connect();
  await c.query("SET search_path = sejoura");
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

export async function makeOrg(name = "Hôtel de test", status: "ACTIVE" | "SUSPENDED" = "ACTIVE") {
  const id = randomUUID();
  await admin((c) =>
    c.query("INSERT INTO organization (id, name, slug, status, suspended_reason) VALUES ($1,$2,$3,$4::organization_status,$5)", [
      id, name, `org-${id.slice(0, 8)}`, status, status === "SUSPENDED" ? "test" : null,
    ]),
  );
  return { id, name };
}

export async function makeAccount(fullName = "Personne Test", status: "ACTIVE" | "SUSPENDED" = "ACTIVE") {
  const email = `u-${randomUUID().slice(0, 8)}@sejoura.test`;
  const user = provider.addUser(email);
  await admin((c) =>
    c.query("INSERT INTO user_account (user_id, email, full_name, status, suspended_reason) VALUES ($1,$2,$3,$4::account_status,$5)", [
      user.userId, email, fullName, status, status === "SUSPENDED" ? "test" : null,
    ]),
  );
  return { ...user, fullName };
}

export async function makeMember(orgId: string, role: Role, fullName = `Test ${role}`) {
  const acc = await makeAccount(fullName);
  const m = await admin((c) =>
    c.query<{ id: string }>("INSERT INTO membership (organization_id, user_id, role) VALUES ($1,$2,$3::role) RETURNING id", [orgId, acc.userId, role]),
  );
  return { ...acc, membershipId: m.rows[0]!.id, role, orgId };
}

export async function makePlatformAdmin(fullName = "Admin Plateforme") {
  const acc = await makeAccount(fullName);
  await admin((c) => c.query("INSERT INTO platform_admin (user_id) VALUES ($1)", [acc.userId]));
  return acc;
}

export function memberSession(m: Awaited<ReturnType<typeof makeMember>>, orgName = "Hôtel de test"): MemberSession {
  return { kind: "MEMBER", userId: m.userId, email: m.email, fullName: m.fullName, organizationId: m.orgId, organizationName: orgName, membershipId: m.membershipId, role: m.role };
}

export function adminSession(a: Awaited<ReturnType<typeof makePlatformAdmin>>): PlatformAdminSession {
  return { kind: "PLATFORM_ADMIN", userId: a.userId, email: a.email, fullName: a.fullName };
}

export async function auditRows(where = "TRUE", params: unknown[] = []) {
  return admin((c) => c.query(`SELECT * FROM audit_log WHERE ${where} ORDER BY created_at, seq`, params).then((r) => r.rows));
}

export type AnySession = Session;

export async function makeRoom(orgId: string, over: Partial<{ number: string; type: "STANDARD" | "CONFORT" | "SUITE"; floor: number; rate: number; state: "LIBRE" | "OCCUPEE" | "A_NETTOYER" | "MAINTENANCE" }> = {}) {
  const number = over.number ?? `R${randomUUID().slice(0, 6)}`;
  const r = await admin((c) =>
    c.query<{ id: string }>(
      "INSERT INTO room (organization_id, number, type, floor, rate, state) VALUES ($1,$2,$3::room_type,$4,$5,$6::room_state) RETURNING id",
      [orgId, number, over.type ?? "STANDARD", over.floor ?? 1, over.rate ?? 25000, over.state ?? "LIBRE"],
    ),
  );
  return { id: r.rows[0]!.id, number };
}
