import type { NextConfig } from "next";

/**
 * Framing rules (clickjacking protection).
 * Every page refuses to load inside an iframe, except public booking pages
 * (/{username}/{eventSlug}), which any site may embed (see public/embed.js).
 * Two-segment app routes (dashboard, admin, API, the invitee manage link) are
 * excluded from the booking-page pattern so they stay unframeable.
 */
const NOT_FRAMEABLE = "frame-ancestors 'none'";
const BOOKING_PAGE =
  "/:username((?!(?:dashboard|admin|api|booking|_next|login|signup|verify-email|403)(?:/|$))[a-z0-9][a-z0-9-]*)/:eventSlug([a-z0-9][a-z0-9-]*)";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: NOT_FRAMEABLE },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // Later rules override earlier ones for the same header key.
        source: BOOKING_PAGE,
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
