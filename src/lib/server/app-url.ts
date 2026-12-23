import "server-only";

/**
 * Absolute base URL for links in emails and OAuth redirects.
 * NEXT_PUBLIC_APP_URL wins; on Vercel the production domain is next; otherwise
 * the origin of the current request.
 */
export function appUrl(req?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined;
  if (vercel) return `https://${vercel}`;
  if (req) return new URL(req.url).origin;
  return "http://localhost:3000";
}
