import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { toBranding, toProfile } from "@/lib/server/mappers";
import { profileUpdateSchema } from "@/lib/server/schemas";

/** GET /api/profile — public identity + booking-page branding. */
export const GET = handle(async () => {
  const user = await requireUser();
  return json({ profile: toProfile(user), branding: toBranding(user) });
});

/** PATCH /api/profile — name, username, bio, avatarUrl, brandColor, timezone, intakeQuestions. */
export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, profileUpdateSchema);

  if (input.username && input.username !== user.username) {
    const taken = await db.user.findUnique({ where: { username: input.username }, select: { id: true } });
    if (taken) throw new ApiError(409, "That username is taken.", { username: ["That username is taken."] });
  }
  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      ...input,
      avatarUrl: input.avatarUrl === "" ? null : input.avatarUrl,
      bio: input.bio === "" ? null : input.bio,
    },
  });
  return json({ profile: toProfile(updated), branding: toBranding(updated) });
});
