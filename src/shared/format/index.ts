export const HOTEL_TIMEZONE = "Africa/Porto-Novo";

/** Jour calendaire (aaaa-mm-jj) d'un instant dans le fuseau de l'hôtel, jamais en UTC. */
export function localDate(instant: Date, timeZone: string = HOTEL_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** jj/MM/aa */
export function formatDate(instant: Date, timeZone: string = HOTEL_TIMEZONE): string {
  const [y, m, d] = localDate(instant, timeZone).split("-");
  return `${d}/${m}/${(y ?? "").slice(2)}`;
}

/** jj/MM/aa HH:mm (heure de l'hôtel) */
export function formatDateTime(instant: Date, timeZone: string = HOTEL_TIMEZONE): string {
  const time = new Intl.DateTimeFormat("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(instant);
  return `${formatDate(instant, timeZone)} ${time}`;
}

/** 1 050 000 FCFA (espace insécable fine entre les groupes). */
export function formatFcfa(amount: number): string {
  const grouped = Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  return `${grouped} FCFA`;
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}
