"use client";

import { useSearchParams } from "next/navigation";
import { AUTH_ERROR_MESSAGES } from "./auth-form";

/** Shows errors passed back in the URL (e.g. a suspended Google account: ?code=suspended). */
export function AuthNotice() {
  const params = useSearchParams();
  const key = params.get("code") ?? params.get("error");
  if (!key) return null;
  const message = AUTH_ERROR_MESSAGES[key] ?? "Sign-in failed. Please try again.";
  return (
    <p className="mb-4 w-full max-w-md rounded-lg border border-[#ecc8bf] bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
      {message}
    </p>
  );
}
