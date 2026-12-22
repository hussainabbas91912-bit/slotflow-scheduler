import { db } from "@/lib/server/db";
import { handle, json, parseBody, requireUser } from "@/lib/server/api";
import { toAvailability } from "@/lib/server/mappers";
import { availabilitySchema } from "@/lib/server/schemas";

/** GET /api/availability — weekly hours and date overrides in the user's timezone. */
export const GET = handle(async () => {
  const user = await requireUser();
  const [rules, overrides] = await Promise.all([
    db.availabilityRule.findMany({ where: { userId: user.id } }),
    db.dateOverride.findMany({ where: { userId: user.id } }),
  ]);
  return json({ availability: toAvailability(user.timezone, rules, overrides) });
});

/** PUT /api/availability — replace the whole schedule atomically. */
export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseBody(req, availabilitySchema);

  const ruleRows = input.weekly.flatMap((d) =>
    d.ranges.map((r) => ({ userId: user.id, dayOfWeek: d.day, startTime: r.start, endTime: r.end, isEnabled: d.enabled })),
  );
  type OverrideRow = { userId: string; date: string; isUnavailable: boolean; startTime: string | null; endTime: string | null };
  const overrideRows = input.overrides.flatMap((o): OverrideRow[] =>
    o.kind === "unavailable" || o.ranges.length === 0
      ? [{ userId: user.id, date: o.date, isUnavailable: true, startTime: null, endTime: null }]
      : o.ranges.map((r) => ({ userId: user.id, date: o.date, isUnavailable: false, startTime: r.start, endTime: r.end })),
  );

  const [, , , rules, overrides] = await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { timezone: input.timezone } }),
    db.availabilityRule.deleteMany({ where: { userId: user.id } }),
    db.dateOverride.deleteMany({ where: { userId: user.id } }),
    db.availabilityRule.createManyAndReturn({ data: ruleRows }),
    db.dateOverride.createManyAndReturn({ data: overrideRows }),
  ]);
  return json({ availability: toAvailability(input.timezone, rules, overrides) });
});
