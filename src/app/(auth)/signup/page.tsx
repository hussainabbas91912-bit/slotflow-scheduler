import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthNotice } from "@/components/auth/auth-notice";

export const metadata: Metadata = { title: "Create account" };

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export default function SignupPage() {
  return (
    <div className="flex w-full flex-col items-center">
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
      <AuthForm mode="signup" googleEnabled={googleEnabled} />
    </div>
  );
}
