/**
 * Auth stubs. Phase 1 has no real accounts: every path just opens the demo
 * dashboard. Phase 2 replaces these with Google OAuth (NextAuth/Auth.js or
 * Supabase Auth) and email + password sign-in.
 */
export interface Credentials {
  email: string;
  password: string;
  name?: string;
}

export async function signInWithEmail(credentials: Credentials): Promise<{ ok: true }> {
  // TODO(phase-2): POST /api/auth/login
  void credentials;
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true };
}

export async function signUpWithEmail(credentials: Credentials): Promise<{ ok: true }> {
  // TODO(phase-2): POST /api/auth/signup
  void credentials;
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true };
}

/** Where the "Continue with Google" button will send people once OAuth is wired. */
export const GOOGLE_OAUTH_START_URL = "/api/auth/signin/google";

export async function signInWithGoogle(): Promise<{ ok: true }> {
  // TODO(phase-2): window.location.href = GOOGLE_OAUTH_START_URL
  await new Promise((r) => setTimeout(r, 400));
  return { ok: true };
}
