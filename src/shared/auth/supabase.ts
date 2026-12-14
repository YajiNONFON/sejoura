import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { conflict } from "@/shared/errors";
import type { AuthProvider } from "./provider";
import { publicKey, secretKey, supabaseUrl } from "./keys";

export async function createSupabaseAuthProvider(): Promise<AuthProvider> {
  const store = await cookies();
  const supabase = createServerClient(supabaseUrl(), publicKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const c of list) store.set(c.name, c.value, c.options);
        } catch {
          // Appelé depuis un composant serveur : le rafraîchissement est fait par le middleware.
        }
      },
    },
  });

  return {
    async getUser() {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user?.email) return null;
      return { userId: data.user.id, email: data.user.email };
    },
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.user?.email) return null;
      return { userId: data.user.id, email: data.user.email };
    },
    async signOut(scope = "local") {
      await supabase.auth.signOut({ scope });
    },
    async updatePassword(newPassword) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      return !error;
    },
    async createUser(email, password) {
      // La clé secrète n'est lue que côté serveur et n'est jamais préfixée NEXT_PUBLIC_.
      const admin = createClient(supabaseUrl(), secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
      const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (created.data.user) return { userId: created.data.user.id, created: true };
      // Compte d'authentification déjà existant (partagé avec une autre application) : on le rattache sans toucher à son mot de passe.
      const list = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existing = list.data?.users.find((u) => u.email?.toLowerCase() === email);
      if (existing) return { userId: existing.id, created: false };
      throw conflict("Création du compte impossible.");
    },
  };
}
