import { redirect } from "next/navigation";
import { currentSessionOrRedirect } from "@/modules/auth";
import { logoutAction } from "@/app/actions";

export const dynamic = "force-dynamic";

/** Espace d'administration : l'interface complète arrive avec le module M7. Les rôles d'hôtel reçoivent 403. */
export default async function AdminHomePage() {
  const session = await currentSessionOrRedirect();
  if (session.kind !== "PLATFORM_ADMIN") redirect("/acces-refuse?r=ROLE");
  return (
    <div className="login">
      <div className="card">
        <h1 className="h">Administration de la plateforme</h1>
        <p className="mu">Connecté en tant que {session.fullName}. L'espace d'administration (établissements, comptes, journal) arrive avec le module M7.</p>
        <form action={logoutAction}><button className="btn" type="submit">Se déconnecter</button></form>
      </div>
    </div>
  );
}
