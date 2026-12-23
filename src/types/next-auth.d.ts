import type { DefaultSession } from "next-auth";

type AppRole = "USER" | "ADMIN";
type AppStatus = "ACTIVE" | "SUSPENDED";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      status: AppStatus;
      username: string | null;
      /** Email verified (Google accounts always; email sign-ups after the 6-digit code). */
      verified: boolean;
    } & DefaultSession["user"];
  }

  interface User {
    role?: AppRole;
    status?: AppStatus;
    username?: string | null;
    verified?: boolean;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    role?: AppRole;
    status?: AppStatus;
    username?: string | null;
    verified?: boolean;
    /** When the role/status were last re-read from the database (ms). */
    checkedAt?: number;
  }
}
