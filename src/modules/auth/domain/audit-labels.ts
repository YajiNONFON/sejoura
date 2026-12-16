import type { AuditAction } from "../types";
import type { Action } from "./permissions";
import { ROLE_LABELS } from "./roles";
import { DENY_MESSAGES, type DenyReason } from "./access";

/** Libellés en français des événements du journal (aucun code technique affiché à l'écran). */
export const ACTION_LABELS: Record<AuditAction, string> = {
  "auth.login.success": "Connexion réussie",
  "auth.login.failed": "Connexion refusée",
  "auth.logout": "Déconnexion",
  "auth.password.change": "Changement de mot de passe",
  "auth.signout_everywhere": "Déconnexion de tous les appareils",
  "security.access_denied": "Accès refusé",
  "security.rate_limited": "Trop de tentatives de connexion",
  "member.add": "Ajout d'un membre",
  "member.change_role": "Changement de rôle",
  "member.revoke": "Retrait d'un membre",
  "account.update_name": "Modification du nom du compte",
  "organization.rename": "Renommage de l'hôtel",
  "admin.organization.suspend": "Suspension de l'établissement",
  "admin.organization.reactivate": "Réactivation de l'établissement",
  "admin.account.suspend": "Suspension d'un compte",
  "admin.account.reactivate": "Réactivation d'un compte",
  "admin.audit.verify": "Vérification de l'intégrité du journal",
  "platform_admin.create": "Création d'un administrateur de la plateforme",
  "room.create": "Ajout d'une chambre",
  "room.update": "Modification d'une chambre",
  "room.rate_change": "Changement de tarif",
  "room.state_change": "Changement d'état d'une chambre",
};

export const CATEGORY_LABELS = {
  AUTH: "Connexion",
  SECURITY: "Sécurité",
  ADMIN: "Administration",
  MEMBER: "Équipe",
  ROOM: "Chambres",
  RESERVATION: "Réservations",
  STAY: "Séjours",
  PAYMENT: "Paiements",
  REVENUE: "Recettes",
  EVENT: "Événements",
} as const;

export const PERMISSION_LABELS: Record<Action, string> = {
  "members.list": "voir l'équipe",
  "members.add": "ajouter un membre",
  "members.changeRole": "changer le rôle d'un membre",
  "members.revoke": "retirer un membre",
  "audit.readOrganization": "consulter le journal",
  "organization.rename": "renommer l'hôtel",
  "account.updateOwn": "modifier son compte",
  "account.changePassword": "changer son mot de passe",
  "rooms.list": "voir les chambres",
  "rooms.viewRate": "voir les tarifs",
  "rooms.availability": "voir les chambres disponibles",
  "rooms.create": "ajouter une chambre",
  "rooms.update": "modifier une chambre",
  "rooms.changeRate": "changer un tarif",
  "rooms.changeState": "changer l'état d'une chambre",
  "platform.organization.suspend": "suspendre un établissement",
  "platform.organization.reactivate": "réactiver un établissement",
  "platform.account.suspend": "suspendre un compte",
  "platform.account.reactivate": "réactiver un compte",
  "platform.audit.read": "consulter le journal de la plateforme",
  "platform.audit.verify": "vérifier l'intégrité du journal",
};

const STATE = { LIBRE: "Libre", OCCUPEE: "Occupée", A_NETTOYER: "À nettoyer", MAINTENANCE: "Maintenance" } as Record<string, string>;
const TYPE = { STANDARD: "Standard", CONFORT: "Confort", SUITE: "Suite" } as Record<string, string>;
const roleLabel = (r: unknown) => (typeof r === "string" ? (ROLE_LABELS[r as keyof typeof ROLE_LABELS] ?? r) : "?");
const fcfa = (n: unknown) => (typeof n === "number" ? `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f")} FCFA` : "?");
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : null);

export function actionLabel(action: string): string {
  return (ACTION_LABELS as Record<string, string>)[action] ?? "Événement";
}

/** Phrase de détail en français pour une ligne du journal (jamais de code technique). */
export function describeAudit(e: { action: string; metadata: unknown }): string {
  const m = (typeof e.metadata === "object" && e.metadata !== null ? e.metadata : {}) as Record<string, unknown>;
  switch (e.action) {
    case "room.state_change": {
      const n = str(m.number);
      const move = `de « ${STATE[String(m.from)] ?? "?"} » à « ${STATE[String(m.to)] ?? "?"} »`;
      const by = m.origin === "stay" ? " (arrivée ou départ d'un client)" : "";
      return `${n ? `Chambre ${n} : ` : ""}${move}${by}`;
    }
    case "room.rate_change": {
      const n = str(m.number);
      return `${n ? `Chambre ${n} : ` : ""}${fcfa(m.from)} → ${fcfa(m.to)} par nuit`;
    }
    case "room.create":
    case "room.update": {
      const parts = [str(m.number) ? `Chambre ${str(m.number)}` : null, typeof m.type === "string" ? TYPE[m.type] ?? null : null, str(m.floor) !== null ? `étage ${str(m.floor)}` : null].filter(Boolean);
      return parts.join(" · ");
    }
    case "member.change_role":
      return `${roleLabel(m.from)} → ${roleLabel(m.to)}`;
    case "member.add":
    case "member.revoke":
      return m.role ? `Rôle : ${roleLabel(m.role)}` : "";
    case "security.access_denied": {
      if (typeof m.action === "string" && m.action in PERMISSION_LABELS) return `Tentative de ${PERMISSION_LABELS[m.action as Action]}`;
      if (typeof m.reason === "string" && m.reason in DENY_MESSAGES) return DENY_MESSAGES[m.reason as DenyReason];
      return "";
    }
    case "auth.login.failed":
      return m.reason === "bad_credentials" ? "Identifiants incorrects" : m.reason === "access_refused" ? "Compte ou établissement sans accès" : "";
    default:
      return "";
  }
}
