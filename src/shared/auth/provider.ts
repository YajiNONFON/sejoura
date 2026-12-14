export interface AuthUser {
  userId: string;
  email: string;
}

/** Fournisseur d'authentification (Supabase Auth en production, simulé dans les tests). */
export interface AuthProvider {
  /** Utilisateur de la requête courante, validé auprès du service d'authentification. */
  getUser(): Promise<AuthUser | null>;
  /** null si l'e-mail ou le mot de passe est incorrect. */
  signIn(email: string, password: string): Promise<AuthUser | null>;
  signOut(scope?: "local" | "global"): Promise<void>;
  updatePassword(newPassword: string): Promise<boolean>;
  /** Crée un compte d'authentification (clé secrète, côté serveur uniquement). `created` est faux si le compte existait déjà. */
  createUser(email: string, password: string): Promise<{ userId: string; created: boolean }>;
}

let override: AuthProvider | null = null;
export const setAuthProviderForTests = (p: AuthProvider | null): void => {
  override = p;
};

export async function getAuthProvider(): Promise<AuthProvider> {
  if (override) return override;
  const { createSupabaseAuthProvider } = await import("./supabase");
  return createSupabaseAuthProvider();
}
