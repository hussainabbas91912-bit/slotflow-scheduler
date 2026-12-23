/**
 * Creates (or updates) the platform owner's ADMIN account from environment
 * variables. Safe to run repeatedly. Never hardcode credentials here.
 *
 *   ADMIN_EMAIL, ADMIN_PASSWORD (required), ADMIN_NAME, ADMIN_USERNAME (optional)
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEFAULT_AVAILABILITY, PASSWORD_RULE } from "../src/lib/server/defaults";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "SlotFlow Admin";
  const username = (process.env.ADMIN_USERNAME?.trim() || "admin").toLowerCase();

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) throw new Error("ADMIN_EMAIL is missing or invalid in .env");
  if (!password) throw new Error("ADMIN_PASSWORD is missing in .env");
  if (!PASSWORD_RULE.test(password)) throw new Error(`ADMIN_PASSWORD is too weak. ${PASSWORD_RULE.message}`);
  if (!/^[a-z0-9-]{3,30}$/.test(username)) throw new Error("ADMIN_USERNAME must be 3-30 chars: a-z, 0-9, hyphen");

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await db.user.upsert({
      where: { email },
      update: { role: "ADMIN", status: "ACTIVE", passwordHash, name, emailVerified: new Date() },
      create: { email, name, username, passwordHash, role: "ADMIN", status: "ACTIVE", timezone: "Asia/Karachi", emailVerified: new Date() },
    });

    const rules = await db.availabilityRule.count({ where: { userId: admin.id } });
    if (rules === 0) {
      await db.availabilityRule.createMany({ data: DEFAULT_AVAILABILITY.map((r) => ({ ...r, userId: admin.id })) });
    }
    console.log(`✔ Admin ready: ${admin.email} (username "${admin.username}")`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error("✖ Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
