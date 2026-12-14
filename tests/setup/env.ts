// Variables d'environnement fixes pour les tests (aucun secret réel).
process.env.AUDIT_IP_SECRET ??= "test-only-secret-0123456789abcdef0123456789";

export const TEST_ADMIN_URL = process.env.TEST_DB_ADMIN_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/sejoura_test";
export const TEST_APP_PASSWORD = "test_password_123";

export function appUrl(): string {
  const u = new URL(TEST_ADMIN_URL);
  u.username = "sejoura_app";
  u.password = TEST_APP_PASSWORD;
  return u.toString();
}
