import { settingsPageController, ROLE_LABELS } from "@/modules/auth";
import { Shell } from "@/shared/ui/Shell";
import { ActionForm } from "@/shared/ui/ActionForm";
import { changePasswordAction, renameOrganizationAction, signOutEverywhereAction, updateNameAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { session } = await settingsPageController();
  if (session.kind !== "MEMBER") return null;
  const isDirector = session.role === "DIRECTOR";
  return (
    <Shell session={session} active="settings">
      <div className="pad">
        <h1 className="t1">Paramètres</h1>
        <div className="two">
          <div>
            {isDirector && (
              <div className="card">
                <h2 className="h">Hôtel</h2>
                <div className="note">Réservé au Directeur.</div>
                <ActionForm action={renameOrganizationAction} submitLabel="Enregistrer" successMessage="Nom de l'hôtel enregistré.">
                  <label className="fld">Nom de l'hôtel<input name="name" defaultValue={session.organizationName} required maxLength={120} /></label>
                  <label className="fld">Fuseau horaire<input value="Africa/Porto-Novo" readOnly /></label>
                  <label className="fld">Devise<input value="FCFA" readOnly /></label>
                </ActionForm>
              </div>
            )}
            <div className="card">
              <h2 className="h">Préférences</h2>
              <label className="fld">Langue<input value="Français" readOnly /></label>
              <label className="fld">Format de date<input value="jj/MM/aa" readOnly /></label>
              <label className="fld">Premier jour de la semaine<input value="Lundi" readOnly /></label>
            </div>
          </div>
          <div>
            <div className="card">
              <h2 className="h">Compte</h2>
              <ActionForm action={updateNameAction} submitLabel="Enregistrer" successMessage="Nom enregistré.">
                <label className="fld">Nom complet<input name="fullName" defaultValue={session.fullName} required maxLength={120} /></label>
                <label className="fld">E-mail<input value={session.email} readOnly /></label>
                <label className="fld">Rôle<input value={ROLE_LABELS[session.role]} readOnly /></label>
              </ActionForm>
            </div>
            <div className="card">
              <h2 className="h">Sécurité</h2>
              <ActionForm action={changePasswordAction} submitLabel="Changer le mot de passe" successMessage="Mot de passe modifié.">
                <label className="fld">Nouveau mot de passe (12 caractères minimum)<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={200} required /></label>
              </ActionForm>
              <form action={signOutEverywhereAction} style={{ marginTop: 12 }}><button className="b2" type="submit">Se déconnecter partout</button></form>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
