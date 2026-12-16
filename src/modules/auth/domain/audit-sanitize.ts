import type { AuditAction } from "../types";

/** Clés autorisées dans `metadata`, par action. Toute autre clé est écartée. */
export const METADATA_ALLOWLIST: Record<AuditAction, readonly string[]> = {
  "auth.login.success": [],
  "auth.login.failed": ["reason"],
  "auth.logout": [],
  "auth.password.change": [],
  "auth.signout_everywhere": [],
  "security.access_denied": ["action", "reason"],
  "security.rate_limited": ["scope"],
  "member.add": ["role"],
  "member.change_role": ["from", "to"],
  "member.revoke": ["role"],
  "account.update_name": [],
  "organization.rename": [],
  "admin.organization.suspend": [],
  "admin.organization.reactivate": [],
  "admin.account.suspend": [],
  "admin.account.reactivate": [],
  "admin.audit.verify": ["firstBadSeq", "scope"],
  "platform_admin.create": [],
  "room.create": ["number", "type", "floor"],
  "room.update": ["number", "type", "floor"],
  "room.rate_change": ["number", "from", "to"],
  "room.state_change": ["number", "from", "to", "origin"],
};

const FORBIDDEN_KEY = /pass(word)?|token|secret|key|cookie|authorization|credential|jwt|phone|telephone|email|mail/i;
const MASKED = "[masqué]";

function looksSensitive(value: string): boolean {
  if (/^eyJ[\w-]{10,}\./.test(value)) return true; // jeton JWT
  if (/\S+@\S+\.\S+/.test(value)) return true; // adresse e-mail
  if (/(\+?\d[\d\s.-]{7,}\d)/.test(value)) return true; // numéro de téléphone
  if (/^[A-Za-z0-9+/_=-]{32,}$/.test(value)) return true; // clé ou jeton long
  return false;
}

export type SafeMetadata = Record<string, string | number | boolean | null>;

export function sanitizeMetadata(action: AuditAction, metadata: Record<string, unknown> | undefined): SafeMetadata {
  const allowed = METADATA_ALLOWLIST[action] ?? [];
  const out: SafeMetadata = {};
  if (!metadata) return out;
  for (const key of allowed) {
    if (!(key in metadata) || FORBIDDEN_KEY.test(key)) continue;
    const v = metadata[key];
    if (v === null || typeof v === "number" || typeof v === "boolean") out[key] = v;
    else if (typeof v === "string") out[key] = looksSensitive(v) ? MASKED : v.slice(0, 200);
  }
  return out;
}
