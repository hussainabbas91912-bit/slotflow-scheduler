import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { DEFAULT_AVAILABILITY, DEFAULT_INTAKE_QUESTIONS } from "@/lib/server/defaults";
import { generateUsername } from "@/lib/server/usernames";

/** Shown on the login page as ?code=suspended. Only raised after the password matched. */
class SuspendedAccount extends CredentialsSignin {
  code = "suspended";
}

class InvalidCredentials extends CredentialsSignin {
  code = "invalid_credentials";
}

const credentialsSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1).max(200),
});

/** How often a signed-in session re-reads role/status from the database. */
const RECHECK_MS = 60_000;

export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),
  // Credentials sign-in requires JWT sessions.
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) throw new InvalidCredentials();
        const { email, password } = parsed.data;

        const user = await db.user.findUnique({ where: { email } });
        // Compare against a dummy hash when the user is missing to keep timing similar.
        const hash = user?.passwordHash ?? "$2b$12$6qlrwIGZODLGKpH26ZMn/uB73IiLP93XejWk2hks7XMQ6dEnqNlM2";
        const ok = await bcrypt.compare(password, hash);
        if (!user || !user.passwordHash || !ok) throw new InvalidCredentials();
        if (user.status === "SUSPENDED") throw new SuspendedAccount();

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.avatarUrl ?? user.image,
          role: user.role,
          status: user.status,
          username: user.username,
          verified: Boolean(user.emailVerified),
        };
      },
    }),
    ...(googleEnabled
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            // "Continue with Google" also works for an existing email/password account
            // with the same address. Safe because signIn() below only accepts emails
            // Google has verified, and linkAccount() removes a password set by anyone
            // who registered that address without proving they own it.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  events: {
    // Google sign-ups (the adapter creates the row): role USER and status ACTIVE come
    // from the schema defaults. Add a username, default questions and Mon–Fri 9–5 hours,
    // and mark the email verified (signIn() only lets Google-verified emails through).
    async createUser({ user }) {
      if (!user.id) return;
      const username = await generateUsername(user.name || user.email || "user");
      await db.user.update({
        where: { id: user.id },
        data: { username, emailVerified: new Date(), intakeQuestions: DEFAULT_INTAKE_QUESTIONS },
      });
      await db.availabilityRule.createMany({
        data: DEFAULT_AVAILABILITY.map((r) => ({ ...r, userId: user.id! })),
      });
    },
    // Google linked to an existing account. If that account never verified its email,
    // its password may belong to someone else who registered the address first:
    // drop it and mark the email verified (the Google owner proved the address).
    async linkAccount({ user, account }) {
      if (account.provider !== "google" || !user.id) return;
      const existing = await db.user.findUnique({ where: { id: user.id }, select: { emailVerified: true } });
      if (existing && !existing.emailVerified) {
        await db.user.update({ where: { id: user.id }, data: { emailVerified: new Date(), passwordHash: null } });
      }
    },
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      // Only accept Google accounts whose email Google has verified (needed for safe linking).
      if (account?.provider === "google" && profile?.email_verified !== true) return "/login?code=google_unverified";
      // Credentials already checked status in authorize(); block suspended OAuth users here.
      if (account?.provider !== "credentials" && user.email) {
        const existing = await db.user.findUnique({ where: { email: user.email }, select: { status: true } });
        if (existing?.status === "SUSPENDED") return "/login?code=suspended";
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user?.id) {
        token.uid = user.id;
        token.checkedAt = 0; // force a fresh read below (OAuth users have no role on `user`)
      }
      const stale =
        !token.checkedAt || token.verified === undefined || Date.now() - token.checkedAt > RECHECK_MS || trigger === "update";
      if (token.uid && stale) {
        const fresh = await db.user.findUnique({
          where: { id: token.uid },
          select: { role: true, status: true, username: true, name: true, avatarUrl: true, image: true, emailVerified: true },
        });
        // Deleted or suspended users lose their session on the next check.
        if (!fresh || fresh.status === "SUSPENDED") return null;
        token.role = fresh.role;
        token.status = fresh.status;
        token.username = fresh.username;
        token.verified = Boolean(fresh.emailVerified);
        token.name = fresh.name;
        token.picture = fresh.avatarUrl ?? fresh.image;
        token.checkedAt = Date.now();
      }
      return token;
    },
    session({ session, token }) {
      if (token.uid) {
        session.user.id = token.uid;
        session.user.role = token.role ?? "USER";
        session.user.status = token.status ?? "ACTIVE";
        session.user.username = token.username ?? null;
        session.user.verified = token.verified ?? false;
      }
      return session;
    },
  },
});
