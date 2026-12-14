import { ActionForm } from "@/shared/ui/ActionForm";
import { loginAction } from "@/app/actions";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <div className="login">
      <div className="card">
        <div className="logo" style={{ margin: "0 0 20px" }}><span className="lg">S</span>Séjoura</div>
        <h1 className="h">Connexion</h1>
        <ActionForm action={loginAction} submitLabel="Se connecter">
          <label className="fld">Adresse e-mail<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
          <label className="fld">Mot de passe<input name="password" type="password" autoComplete="current-password" required maxLength={200} /></label>
        </ActionForm>
        <p className="mu" style={{ marginBottom: 0 }}>Application de démonstration : données fictives.</p>
      </div>
    </div>
  );
}
