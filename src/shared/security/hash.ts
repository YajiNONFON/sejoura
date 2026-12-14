import { createHmac } from "node:crypto";

function secret(): string {
  const s = process.env.AUDIT_IP_SECRET;
  if (!s || s.length < 32) throw new Error("AUDIT_IP_SECRET manquant ou trop court (32 caractères minimum).");
  return s;
}

/** Empreinte HMAC : permet de repérer les répétitions sans conserver l'IP ni l'e-mail en clair. */
export function hmacHex(value: string): string {
  return createHmac("sha256", secret()).update(value.trim().toLowerCase()).digest("hex");
}

export interface RequestMeta {
  ipHash: string | null;
  userAgent: string | null;
}

export function requestMetaFromHeaders(headers: Headers): RequestMeta {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headers.get("x-real-ip") || null;
  const ua = headers.get("user-agent");
  return {
    ipHash: ip ? hmacHex(ip) : null,
    userAgent: ua ? ua.slice(0, 200) : null,
  };
}
