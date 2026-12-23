import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/server/api";
import { appUrl } from "@/lib/server/app-url";
import { CALENDAR_STATE_COOKIE as STATE_COOKIE, emailFromIdToken, exchangeCode, saveConnection } from "@/lib/server/google-calendar";

/** GET /api/integrations/google/callback — Google redirects here after consent. */
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const back = new URL("/dashboard/integrations", appUrl(req));
  const jar = await cookies();
  const expected = jar.get(STATE_COOKIE)?.value;
  jar.delete({ name: STATE_COOKIE, path: "/api/integrations/google" });

  const fail = (reason: string) => {
    back.searchParams.set("calendar", reason);
    return NextResponse.redirect(back);
  };

  if (url.searchParams.get("error")) return fail("denied"); // user pressed Cancel
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || !expected || state !== expected) return fail("invalid_state");

  try {
    const tokens = await exchangeCode(code, `${appUrl(req)}/api/integrations/google/callback`);
    const granted = (tokens.scope ?? "").split(" ");
    if (!granted.includes("https://www.googleapis.com/auth/calendar.events")) return fail("missing_permissions");
    await saveConnection(user.id, tokens, emailFromIdToken(tokens.id_token));
  } catch (err) {
    console.error("[gcal] OAuth code exchange failed:", err);
    return fail("error");
  }
  back.searchParams.set("calendar", "connected");
  return NextResponse.redirect(back);
});
