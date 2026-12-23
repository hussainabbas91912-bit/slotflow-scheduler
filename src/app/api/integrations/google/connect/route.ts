import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/server/api";
import { appUrl } from "@/lib/server/app-url";
import { randomToken } from "@/lib/server/crypto";
import { CALENDAR_STATE_COOKIE as STATE_COOKIE, consentUrl, googleCalendarConfigured } from "@/lib/server/google-calendar";

/**
 * GET /api/integrations/google/connect — start the Calendar OAuth flow.
 * A random state goes in a short-lived httpOnly cookie and is checked in the callback (CSRF).
 */
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const back = new URL("/dashboard/integrations", appUrl(req));
  if (!googleCalendarConfigured()) {
    back.searchParams.set("calendar", "not_configured");
    return NextResponse.redirect(back);
  }
  const state = randomToken(24);
  const redirectUri = `${appUrl(req)}/api/integrations/google/callback`;
  const res = NextResponse.redirect(consentUrl({ state, redirectUri, loginHint: user.email }));
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: redirectUri.startsWith("https://"),
    sameSite: "lax",
    path: "/api/integrations/google",
    maxAge: 600,
  });
  return res;
});
