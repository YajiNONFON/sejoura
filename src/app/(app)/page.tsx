import { redirect } from "next/navigation";
import { currentSessionOrRedirect } from "@/modules/auth";
import { Shell } from "@/shared/ui/Shell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await currentSessionOrRedirect();
  if (session.kind !== "MEMBER") return null;
  if (session.role === "HOUSEKEEPING") redirect("/chambres");
  return (
    <Shell session={session} active="home">
      <div className="pad">
        <h1 className="t1">Bienvenue, {session.fullName}</h1>
        <div className="card">
          <h2 className="h">Tableau de bord</h2>
          <p className="mu" style={{ margin: 0 }}>
            Les écrans Planning et Tableau de bord arrivent avec les modules suivants. Dans cette version (M2), vous pouvez gérer les chambres, votre équipe, votre compte et consulter le journal.
          </p>
        </div>
      </div>
    </Shell>
  );
}
