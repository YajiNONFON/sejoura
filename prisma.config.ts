import "dotenv/config";
import { defineConfig } from "prisma/config";

// DIRECT_URL = connexion du rôle de migration (jamais celle de l'application).
export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: process.env.DIRECT_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres?schema=sejoura",
  },
});
