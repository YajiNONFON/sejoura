import { teamPageController, ROLE_LABELS, CATEGORY_LABELS, actionLabel, describeAudit } from "@/modules/auth";
import { Shell } from "@/shared/ui/Shell";
import { ActionForm } from "@/shared/ui/ActionForm";
import { formatDateTime } from "@/shared/format";
import { addMemberAction, changeRoleAction, revokeMemberAction } from "@/app/actions";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const OUTCOME: Record<string, { label: string; cls: string }> = {
  SUCCESS: { label: "Succès", cls: "s" },
  DENIED: { label: "Refusé", cls: "d" },
  FAILED: { label: "Échec", cls: "f" },
};

export default async function TeamPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { session, members, audit } = await teamPageController(sp);
  if (session.kind !== "MEMBER") return null;
  const page = Number(typeof sp.page === "string" ? sp.page : 1) || 1;
  const names = new Map(members.map((m) => [m.userId, m.fullName]));
  const pages = Math.max(1, Math.ceil(audit.total / audit.pageSize));
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "page" && v) u.set(k, v);
    u.set("page", String(p));
    return `?${u.toString()}`;
  };
  return (
    <Shell session={session} active="team">
      <div className="pad">
        <h1 className="t1">Équipe</h1>
        <div className="card">
          <h2 className="h">Membres</h2>
          <div className="scroll">
            <table className="tab">
              <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Dernière connexion</th><th>Actions</th></tr></thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id}>
                    <td>{m.fullName}{m.isSelf ? " (vous)" : ""}</td>
                    <td>{m.email}</td>
                    <td>{ROLE_LABELS[m.role]}</td>
                    <td>{m.status === "ACTIVE" ? (m.accountStatus === "ACTIVE" ? "Actif" : "Compte suspendu") : "Retiré"}</td>
                    <td>{m.lastLoginAt ? formatDateTime(m.lastLoginAt) : "—"}</td>
                    <td>
                      {m.status === "ACTIVE" && !m.isSelf && (
                        <div className="inline">
                          <ActionForm action={changeRoleAction} submitLabel="Changer le rôle" buttonClass="b2" className="inline" successMessage="Rôle modifié.">
                            <input type="hidden" name="membershipId" value={m.id} />
                            <select name="role" defaultValue={m.role} aria-label={`Rôle de ${m.fullName}`}>
                              <option value="DIRECTOR">Directeur</option><option value="RECEPTION">Réception</option><option value="HOUSEKEEPING">Ménage</option>
                            </select>
                          </ActionForm>
                          <ActionForm action={revokeMemberAction} submitLabel="Retirer de l'équipe" buttonClass="b2" className="inline">
                            <input type="hidden" name="membershipId" value={m.id} />
                          </ActionForm>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h2 className="h">Ajouter un membre</h2>
          <ActionForm action={addMemberAction} submitLabel="Ajouter" successMessage="Membre ajouté.">
            <div className="two">
              <label className="fld">Nom complet<input name="fullName" required maxLength={120} /></label>
              <label className="fld">Adresse e-mail<input name="email" type="email" required maxLength={254} /></label>
            </div>
            <label className="fld">Rôle
              <select name="role" defaultValue="RECEPTION"><option value="RECEPTION">Réception</option><option value="HOUSEKEEPING">Ménage</option><option value="DIRECTOR">Directeur</option></select>
            </label>
          </ActionForm>
        </div>
        <div className="card">
          <h2 className="h">Journal de l'hôtel</h2>
          <form className="filters" method="get">
            <label>Catégorie<select name="category" defaultValue={typeof sp.category === "string" ? sp.category : ""}><option value="">Toutes</option><option value="AUTH">Connexion</option><option value="SECURITY">Sécurité</option><option value="MEMBER">Équipe</option><option value="ROOM">Chambres</option><option value="ADMIN">Administration</option></select></label>
            <label>Résultat<select name="outcome" defaultValue={typeof sp.outcome === "string" ? sp.outcome : ""}><option value="">Tous</option><option value="SUCCESS">Succès</option><option value="DENIED">Refusé</option><option value="FAILED">Échec</option></select></label>
            <label>Du<input type="date" name="from" defaultValue={typeof sp.from === "string" ? sp.from : ""} /></label>
            <label>Au<input type="date" name="to" defaultValue={typeof sp.to === "string" ? sp.to : ""} /></label>
            <button className="b2" type="submit">Filtrer</button>
          </form>
          <div className="scroll">
            <table className="tab">
              <thead><tr><th>Date</th><th>Utilisateur</th><th>Rôle</th><th>Événement</th><th>Détail</th><th>Résultat</th></tr></thead>
              <tbody>
                {audit.rows.length === 0 && <tr><td colSpan={6} className="mu">Aucun événement pour ces filtres.</td></tr>}
                {audit.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{formatDateTime(r.createdAt)}</td>
                    <td>{r.actorKind === "PLATFORM_ADMIN" ? "Administration Séjoura" : (r.actorUserId ? (names.get(r.actorUserId) ?? "Ancien membre") : "Visiteur anonyme")}</td>
                    <td>{r.actorRole ? (ROLE_LABELS[r.actorRole as keyof typeof ROLE_LABELS] ?? r.actorRole) : "—"}</td>
                    <td>{actionLabel(r.action)}<span className="mu" style={{ display: "block" }}>{CATEGORY_LABELS[r.category]}</span></td>
                    <td>{[describeAudit(r), r.reason ? `Motif : ${r.reason}` : ""].filter(Boolean).join(" · ") || "—"}</td>
                    <td><span className={`tg ${OUTCOME[r.outcome]?.cls ?? "s"}`}>{OUTCOME[r.outcome]?.label ?? r.outcome}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            {page > 1 && <a href={qs(page - 1)}>‹ Précédent</a>}
            <span className="mu">Page {page} sur {pages}</span>
            {page < pages && <a href={qs(page + 1)}>Suivant ›</a>}
          </div>
        </div>
      </div>
    </Shell>
  );
}
