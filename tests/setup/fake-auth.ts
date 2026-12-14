import { randomUUID } from "node:crypto";
import type { AuthProvider, AuthUser } from "../../src/shared/auth/provider";

/** Fournisseur d'authentification simulé : la vérification de session Supabase réelle est dans tests/supabase. */
export class FakeAuthProvider implements AuthProvider {
  users = new Map<string, { userId: string; password: string }>();
  current: AuthUser | null = null;
  signOuts: Array<"local" | "global"> = [];
  created: string[] = [];
  passwordUpdates: string[] = [];

  addUser(email: string, password = "correct-horse-battery"): AuthUser {
    const user = { userId: randomUUID(), email };
    this.users.set(email, { userId: user.userId, password });
    return user;
  }
  as(user: AuthUser | null): void {
    this.current = user;
  }
  async getUser() {
    return this.current;
  }
  async signIn(email: string, password: string) {
    const u = this.users.get(email);
    if (!u || u.password !== password) return null;
    this.current = { userId: u.userId, email };
    return this.current;
  }
  async signOut(scope: "local" | "global" = "local") {
    this.signOuts.push(scope);
    this.current = null;
  }
  async updatePassword(p: string) {
    this.passwordUpdates.push(p);
    return p.length >= 12;
  }
  async createUser(email: string, password: string) {
    this.created.push(email);
    const existing = this.users.get(email);
    if (existing) return { userId: existing.userId, created: false };
    const u = this.addUser(email, password);
    return { userId: u.userId, created: true };
  }
}
