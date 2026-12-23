import "server-only";
import type { EventType as DbEventType, User } from "@/generated/prisma/client";
import type { PublicBookingContext } from "@/types";
import { db } from "./db";
import { toAvailability, toBranding, toEventType, toProfile } from "./mappers";
import { busyBlocks } from "./scheduling";

/**
 * Everything a public booking (or invitee reschedule) page needs, without private data:
 * no host email, no invitee details in busy times, no fallback meeting link.
 */
export async function publicBookingContext(host: User, eventType: DbEventType, excludeBookingId?: string): Promise<PublicBookingContext> {
  const [rules, overrides, busy] = await Promise.all([
    db.availabilityRule.findMany({ where: { userId: host.id } }),
    db.dateOverride.findMany({ where: { userId: host.id } }),
    busyBlocks(db, host.id, excludeBookingId),
  ]);
  const et = toEventType(eventType);
  return {
    profile: { ...toProfile(host), email: "" },
    eventType: et.locationKind === "google_meet" ? { ...et, locationDetails: "" } : et,
    branding: toBranding(host),
    availability: toAvailability(host.timezone, rules, overrides),
    busy,
  };
}
