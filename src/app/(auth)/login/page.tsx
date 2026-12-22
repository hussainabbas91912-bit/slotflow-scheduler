import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthNotice } from "@/components/auth/auth-notice";

export const metadata: Metadata = { title: "Sign in" };

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export default function LoginPage() {
  return (
    <div className="flex w-full flex-col items-center">
      <Suspense fallback={null}>
        <AuthNotice />
      </Suspense>
      <AuthForm mode="login" googleEnabled={googleEnabled} />
    </div>
  );
}
