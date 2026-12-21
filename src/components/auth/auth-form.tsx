"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { GoogleIcon } from "./google-icon";
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from "@/lib/auth";

type Mode = "login" | "signup";

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const isSignup = mode === "signup";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (isSignup && name.trim().length < 2) return setError("Please enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    setPending("email");
    await (isSignup ? signUpWithEmail({ name, email, password }) : signInWithEmail({ email, password }));
    router.push("/dashboard");
  }

  async function onGoogle() {
    setPending("google");
    await signInWithGoogle();
    router.push("/dashboard");
  }

  return (
    <div className="card w-full max-w-md p-7 sm:p-8">
      <h1 className="text-2xl font-bold">{isSignup ? "Create your SlotFlow account" : "Welcome back"}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {isSignup ? "Start sharing your booking link in under two minutes." : "Sign in to manage your event types and bookings."}
      </p>

      <button type="button" onClick={onGoogle} disabled={pending !== null} className="btn btn-secondary mt-6 w-full py-3">
        {pending === "google" ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon />}
        Continue with Google
      </button>

      <div className="my-6 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" /> or with email <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4 text-left" noValidate>
        {isSignup && (
          <div>
            <label htmlFor="name" className="label">Full name</label>
            <input id="name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ayesha Khan" />
          </div>
        )}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="label">Password</label>
            {!isSignup && <span className="mb-1.5 text-xs text-muted">Forgot password? (Phase 2)</span>}
          </div>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              className="input pr-10"
              autoComplete={isSignup ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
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
        </div>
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
