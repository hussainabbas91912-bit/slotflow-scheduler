"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { GoogleIcon } from "./google-icon";
import { slugify } from "@/lib/utils";
import { detectTimezone } from "@/lib/scheduling/timezones";

type Mode = "login" | "signup";
type FieldErrors = Partial<Record<"name" | "email" | "username" | "password", string>>;

const PASSWORD_HINT = "At least 10 characters with upper and lower case letters and a number.";

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  suspended: "This account has been suspended. Contact support if you think this is a mistake.",
  invalid_credentials: "Incorrect email or password.",
  credentials: "Incorrect email or password.",
  OAuthAccountNotLinked: "This email is already registered with a password. Sign in with your email and password.",
  google_unverified: "Google hasn't verified this email address yet. Verify it with Google, or sign up with email and a password.",
  AccessDenied: "Access denied.",
  OAuthCallbackError: "Google sign-in was cancelled or failed. Please try again.",
  Configuration: "Sign-in is temporarily unavailable. Please try again later.",
};

/** Only allow same-site relative redirects after sign-in. */
function safeCallbackUrl(fallback: string): string {
  const raw = new URLSearchParams(window.location.search).get("callbackUrl");
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : fallback;
}

export function AuthForm({ mode, googleEnabled }: { mode: Mode; googleEnabled: boolean }) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState<"email" | "google" | null>(null);

  async function credentialsSignIn(next?: string) {
    const res = await signIn("credentials", { email, password, redirect: false });
    if (!res || res.error) {
      setError(AUTH_ERROR_MESSAGES[res?.code ?? ""] ?? AUTH_ERROR_MESSAGES.credentials);
      setPending(null);
      return;
    }
    // Unverified accounts are sent on to /verify-email by the proxy.
    router.replace(next ?? safeCallbackUrl("/dashboard"));
    router.refresh();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const errs: FieldErrors = {};
    if (isSignup && name.trim().length < 2) errs.name = "Please enter your full name.";
    if (isSignup && !/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username)) errs.username = "3–30 characters: lowercase letters, numbers and hyphens.";
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Please enter a valid email address.";
    if (isSignup && !(password.length >= 10 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password))) errs.password = PASSWORD_HINT;
    if (!isSignup && !password) errs.password = "Please enter your password.";
    if (Object.keys(errs).length) return setFieldErrors(errs);

    setPending("email");
    if (isSignup) {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, username, password, timezone: detectTimezone() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const details = (body.details ?? {}) as Record<string, string[]>;
        setFieldErrors(Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v[0]])) as FieldErrors);
        setError(body.error ?? "Could not create your account.");
        setPending(null);
        return;
      }
    }
    await credentialsSignIn(isSignup ? "/verify-email" : undefined);
  }

  async function onGoogle() {
    setPending("google");
    await signIn("google", { redirectTo: safeCallbackUrl("/dashboard") });
  }

  return (
    <div className="card w-full max-w-md p-7 sm:p-8">
      <h1 className="text-2xl font-bold">{isSignup ? "Create your SlotFlow account" : "Welcome back"}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {isSignup ? "Start sharing your booking link in under two minutes." : "Sign in to manage your event types and bookings."}
      </p>

      {googleEnabled && (
        <>
          <button type="button" onClick={onGoogle} disabled={pending !== null} className="btn btn-secondary mt-6 w-full py-3">
            {pending === "google" ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon />}
            Continue with Google
          </button>
          <div className="my-6 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} className={`space-y-4 text-left ${googleEnabled ? "" : "mt-6"}`} noValidate>
        {isSignup && (
          <>
            <Field id="name" label="Full name" error={fieldErrors.name}>
              <input
                id="name"
                className="input"
                autoComplete="name"
                value={name}
                placeholder="Ayesha Khan"
                onChange={(e) => {
                  setName(e.target.value);
                  if (!usernameTouched) setUsername(slugify(e.target.value).slice(0, 30));
                }}
              />
            </Field>
            <Field id="username" label="Username" error={fieldErrors.username}>
              <div className="flex items-stretch overflow-hidden rounded-[10px] border border-line-strong focus-within:border-accent">
                <span className="flex items-center border-r border-line bg-cream px-3 text-xs text-muted">slotflow.app/</span>
                <input
                  id="username"
                  className="w-full bg-card px-3 py-2.5 text-sm text-ink-strong outline-none"
                  autoComplete="username"
                  value={username}
                  placeholder="ayesha-khan"
                  onChange={(e) => {
                    setUsernameTouched(true);
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  }}
                />
              </div>
            </Field>
          </>
        )}
        <Field id="email" label="Email" error={fieldErrors.email}>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </Field>
        <Field id="password" label="Password" error={fieldErrors.password} hint={isSignup ? PASSWORD_HINT : undefined}>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              className="input pr-10"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        {error && <p className="rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">{error}</p>}
        <button type="submit" className="btn btn-primary w-full py-3" disabled={pending !== null}>
          {pending === "email" && <Loader2 className="size-4 animate-spin" />}
          {isSignup ? "Create account" : "Sign In"}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted">
        {isSignup ? "Already have an account? " : "New to SlotFlow? "}
        <Link href={isSignup ? "/login" : "/signup"} className="font-semibold text-ink-strong underline decoration-accent decoration-2 underline-offset-4">
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {error ? <p className="mt-1 text-xs text-danger">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
