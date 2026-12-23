"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { signOut, useSession } from "next-auth/react";
import { Loader2, MailCheck } from "lucide-react";
import { useNow } from "@/lib/use-now";

interface Status {
  email: string;
  verified: boolean;
  expiresAt: string | null;
  resendAvailableAt: string | null;
}

const LENGTH = 6;

function mmss(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export function VerifyEmailForm() {
  const router = useRouter();
  const { update } = useSession();
  const now = useNow(1000);
  const [status, setStatus] = useState<Status | null>(null);
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(""));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<"verify" | "resend" | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/auth/verify-email", { cache: "no-store" });
    if (res.status === 401) return router.replace("/login?callbackUrl=/verify-email");
    const data = (await res.json()) as Status;
    setStatus(data);
  }, [router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch of server state
    void load();
  }, [load]);

  const finish = useCallback(async () => {
    // update() with a body POSTs to the session endpoint (trigger "update"), which
    // re-reads the account so the session cookie knows the email is verified.
    await update({});
    router.replace("/dashboard");
    router.refresh();
  }, [router, update]);

  useEffect(() => {
    if (status?.verified) void finish();
  }, [status?.verified, finish]);

  async function submit(code: string) {
    if (pending) return;
    setPending("verify");
    setError(null);
    setNotice(null);
    const { ok, data } = await post("/api/auth/verify-email", { code });
    if (ok) {
      setNotice("Email verified. Opening your dashboard…");
      await finish();
      return;
    }
    setError(data.error ?? "Could not verify the code.");
    setDigits(Array(LENGTH).fill(""));
    inputs.current[0]?.focus();
    setPending(null);
    void load();
  }

  async function resend() {
    setPending("resend");
    setError(null);
    setNotice(null);
    const { ok, data } = await post("/api/auth/resend-code");
    setPending(null);
    if (!ok) return setError(data.error ?? "Could not send a new code.");
    setStatus((s) => (s ? { ...s, expiresAt: data.expiresAt, resendAvailableAt: data.resendAvailableAt } : s));
    setDigits(Array(LENGTH).fill(""));
    setNotice(`We sent a new code to ${status?.email}.`);
    inputs.current[0]?.focus();
  }

  function setDigit(i: number, value: string) {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      setDigits((d) => d.map((x, j) => (j === i ? "" : x)));
      return;
    }
    const next = [...digits];
    for (let k = 0; k < clean.length && i + k < LENGTH; k++) next[i + k] = clean[k];
    setDigits(next);
    const focus = Math.min(i + clean.length, LENGTH - 1);
    inputs.current[focus]?.focus();
    if (next.every(Boolean)) void submit(next.join(""));
  }

  function onKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) inputs.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < LENGTH - 1) inputs.current[i + 1]?.focus();
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!text) return;
    e.preventDefault();
    setDigit(0, text);
  }

  if (!status) {
    return (
      <div className="card flex w-full max-w-md items-center gap-2 p-8 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" /> Loading…
      </div>
    );
  }

  const expiresIn = status.expiresAt ? Date.parse(status.expiresAt) - now : 0;
  const resendIn = status.resendAvailableAt ? Date.parse(status.resendAvailableAt) - now : 0;
  const expired = expiresIn <= 0;

  return (
    <div className="card w-full max-w-md p-7 sm:p-8">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-accent-soft text-[#57452C]">
        <MailCheck className="size-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-bold">Check your email</h1>
      <p className="mt-1.5 text-sm text-muted">
        Enter the 6-digit code we sent to <strong className="break-all text-ink">{status.email}</strong>.
      </p>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (digits.every(Boolean)) void submit(digits.join(""));
        }}
      >
        <fieldset className="flex justify-between gap-2" disabled={pending === "verify"}>
          <legend className="sr-only">Verification code</legend>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                inputs.current[i] = el;
              }}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={onPaste}
              onFocus={(e) => e.target.select()}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={LENGTH}
              autoFocus={i === 0}
              aria-label={`Digit ${i + 1}`}
              className="input h-14 w-full max-w-12 px-0 text-center text-2xl font-bold tabular-nums"
            />
          ))}
        </fieldset>

        <p className="mt-3 text-xs text-muted" aria-live="polite">
          {status.expiresAt && !expired ? <>Code expires in <strong className="tabular-nums text-ink">{mmss(expiresIn)}</strong></> : "This code has expired. Request a new one below."}
        </p>

        {error && <p role="alert" className="mt-4 rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        {notice && <p role="status" className="mt-4 rounded-lg border border-[#bfe0ca] bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>}

        <button type="submit" className="btn btn-primary mt-5 w-full py-3" disabled={pending !== null || !digits.every(Boolean)}>
          {pending === "verify" && <Loader2 className="size-4 animate-spin" />} Verify email
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-sm">
        <button type="button" className="btn btn-secondary" onClick={resend} disabled={pending !== null || resendIn > 0}>
          {pending === "resend" && <Loader2 className="size-4 animate-spin" />}
          {resendIn > 0 ? `Resend code in ${mmss(resendIn)}` : "Resend code"}
        </button>
        <button type="button" className="text-muted underline underline-offset-4 hover:text-ink" onClick={() => signOut({ redirectTo: "/login" })}>
          Use a different account
        </button>
      </div>
    </div>
  );
}
