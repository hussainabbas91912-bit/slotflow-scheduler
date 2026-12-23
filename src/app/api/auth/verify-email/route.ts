import { z } from "zod";
import { ApiError, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { codeStatus, verifyCode } from "@/lib/server/verification";

const schema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email.") });

/** GET /api/auth/verify-email — who is verifying and when the current code expires. */
export const GET = handle(async () => {
  const user = await requireUser({ allowUnverified: true });
  if (user.emailVerified) return json({ email: user.email, verified: true, expiresAt: null, resendAvailableAt: null });
  return json({ email: user.email, verified: false, ...(await codeStatus(user.email)) });
});

/** POST /api/auth/verify-email — { code }. Max 5 tries per code; codes last 10 minutes. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser({ allowUnverified: true });
  if (user.emailVerified) throw new ApiError(409, "Your email is already verified.");
  const { code } = await parseBody(req, schema);
  await verifyCode(user.id, user.email, code);
  return json({ verified: true });
});
