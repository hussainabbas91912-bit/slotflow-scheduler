import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { ApiError, handle, json, parseBody } from "@/lib/server/api";
import { DEFAULT_AVAILABILITY, DEFAULT_INTAKE_QUESTIONS, PASSWORD_RULE } from "@/lib/server/defaults";
import { isUsernameAllowed } from "@/lib/server/usernames";

const signupSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80),
  email: z.email("Please enter a valid email address.").transform((v) => v.trim().toLowerCase()),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .refine(isUsernameAllowed, "Use 3–30 characters: lowercase letters, numbers and hyphens (not a reserved word)."),
  password: z.string().max(200).refine(PASSWORD_RULE.test, PASSWORD_RULE.message),
  timezone: z
    .string()
    .max(64)
    .refine((tz) => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "Unknown timezone.")
    .default("UTC"),
});

/** POST /api/auth/signup — create an account. The client signs in afterwards. */
export const POST = handle(async (req: Request) => {
  const input = await parseBody(req, signupSchema);

  const [emailTaken, usernameTaken] = await Promise.all([
    db.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    db.user.findUnique({ where: { username: input.username }, select: { id: true } }),
  ]);
  if (emailTaken) throw new ApiError(409, "An account with this email already exists.", { email: ["Already registered. Try signing in."] });
  if (usernameTaken) throw new ApiError(409, "That username is taken.", { username: ["That username is taken."] });

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await db.user.create({
    data: {
      name: input.name,
      email: input.email,
      username: input.username,
      passwordHash,
      timezone: input.timezone,
      intakeQuestions: DEFAULT_INTAKE_QUESTIONS,
      availabilityRules: { createMany: { data: DEFAULT_AVAILABILITY } },
    },
    select: { id: true, email: true, username: true },
  });

  return json({ user }, 201);
});
