import { ApiError, handle, json, requireUser } from "@/lib/server/api";
import { codeStatus, issueCode } from "@/lib/server/verification";

/** POST /api/auth/resend-code — replace the code with a new one (1/minute, 5/hour). */
export const POST = handle(async () => {
  const user = await requireUser({ allowUnverified: true });
  if (user.emailVerified) throw new ApiError(409, "Your email is already verified.");
  await issueCode(user, { enforceLimits: true });
  return json({ sent: true, ...(await codeStatus(user.email)) });
});
