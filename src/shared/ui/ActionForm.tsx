"use client";
import { useActionState, type ReactNode } from "react";

type State = { ok: true; data: unknown } | { ok: false; error: string; fields?: Record<string, string> } | null;

/** Formulaire relié à une action serveur : affiche l'erreur ou le succès, champ par champ. */
export function ActionForm(props: {
  action: (state: State, formData: FormData) => Promise<State>;
  children: ReactNode;
  submitLabel: string;
  successMessage?: string;
  className?: string;
  buttonClass?: string;
}) {
  const [state, formAction, pending] = useActionState(props.action, null);
  return (
    <form action={formAction} className={props.className}>
      {state && !state.ok && (
        <div className="err" role="alert">
          {state.error}
          {state.fields && (
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {Object.entries(state.fields).map(([k, v]) => (
                <li key={k}>{v}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {state?.ok && props.successMessage && (
        <div className="ok" role="status">
          {props.successMessage}
          {typeof state.data === "object" && state.data !== null && "temporaryPassword" in state.data && typeof state.data.temporaryPassword === "string" && (
            <p style={{ margin: "8px 0 0" }}>
              Mot de passe provisoire (affiché une seule fois, à transmettre à la personne) : <strong>{state.data.temporaryPassword}</strong>
              <br />
              Elle doit le changer dès sa première connexion, dans Paramètres.
            </p>
          )}
        </div>
      )}
      {props.children}
      <button className={props.buttonClass ?? "btn"} type="submit" disabled={pending}>
        {pending ? "Patientez…" : props.submitLabel}
      </button>
    </form>
  );
}
