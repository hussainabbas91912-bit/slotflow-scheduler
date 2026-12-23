import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";
import { auth } from "@/auth";
import { db } from "./db";

/** Error with an HTTP status, turned into a JSON response by `handle()`. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function json<T>(data: T, init?: number | ResponseInit) {
  return NextResponse.json(data, typeof init === "number" ? { status: init } : init);
}

/** Wraps a route handler: ApiError → JSON with its status, anything else → 500. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      // Let Next.js internals (e.g. "this route is dynamic" during build) pass through.
      unstable_rethrow(err);
      if (err instanceof ApiError) {
        return json({ error: err.message, ...(err.details ? { details: err.details } : {}) }, err.status);
      }
      console.error("[api]", err);
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}

/** Parse and validate a JSON body. 400 with field errors when invalid. */
export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON.");
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const { formErrors, fieldErrors } = z.flattenError(result.error);
    throw new ApiError(400, formErrors[0] ?? "Invalid request.", fieldErrors);
  }
  return result.data;
}

/**
 * The signed-in user, re-read from the database on every call so a suspended,
 * demoted or deleted user is rejected immediately. 401 when signed out, 403
 * when suspended or (unless allowUnverified) the email isn't verified yet.
 */
export async function requireUser(opts: { allowUnverified?: boolean } = {}) {
  const session = await auth();
  if (!session?.user?.id) throw new ApiError(401, "You need to sign in.");
  const user = await db.user.findUnique({ where: { id: session.user.id } });
  if (!user) throw new ApiError(401, "Your account no longer exists.");
  if (user.status === "SUSPENDED") throw new ApiError(403, "Your account is suspended.");
  if (!user.emailVerified && !opts.allowUnverified) {
    throw new ApiError(403, "Please verify your email address first.", { code: ["email_unverified"] });
  }
  return user;
}

/** Like requireUser(), and the user must be an ADMIN. 403 otherwise. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new ApiError(403, "Admins only.");
  return user;
}
