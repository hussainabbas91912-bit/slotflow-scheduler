import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Empty during `prisma generate` on CI/Vercel builds that have no database yet.
    url: process.env.DATABASE_URL ?? "",
  },
});
