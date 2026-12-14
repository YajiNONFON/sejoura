import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

/** Client ou transaction : les repositories acceptent les deux. */
export type Db = Prisma.TransactionClient;
export type Root = PrismaClient;

const DB_SCHEMA = "sejoura";

function stripSchemaParam(url: string): string {
  const u = new URL(url);
  u.searchParams.delete("schema");
  return u.toString();
}

export function createPrismaClient(url: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString: stripSchemaParam(url) }, { schema: DB_SCHEMA });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { __sejouraPrisma?: PrismaClient };
let override: PrismaClient | null = null;

/** Seule porte d'entrée vers la base pour les services. */
export function getDb(): PrismaClient {
  if (override) return override;
  if (!globalForPrisma.__sejouraPrisma) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL manquant.");
    globalForPrisma.__sejouraPrisma = createPrismaClient(url);
  }
  return globalForPrisma.__sejouraPrisma;
}

export const setDbForTests = (client: PrismaClient | null): void => {
  override = client;
};
