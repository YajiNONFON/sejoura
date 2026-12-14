import { DENY_MESSAGES, type DenyReason } from "@/modules/auth";
import { logoutAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default async function AccessDeniedPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  // Seuls les motifs connus sont affichés : aucun texte venant de l'URL.
  const message = r && r in DENY_MESSAGES ? DENY_MESSAGES[r as DenyReason] : "Accès refusé. Contactez l'administration.";
  return (
    <div className="login">
      <div className="card">
        <h1 className="h">Accès refusé</h1>
        <p role="alert">{message}</p>
        <form action={logoutAction}><button className="btn" type="submit">Se déconnecter</button></form>
      </div>
    </div>
  );
}
