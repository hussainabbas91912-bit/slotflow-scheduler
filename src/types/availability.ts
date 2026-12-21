/** 0 = Sunday … 6 = Saturday (matches Date#getDay). */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** A local wall-clock range in 24h "HH:mm" format, in the host's timezone. */
export interface TimeRange {
  start: string;
  end: string;
}

export interface WeeklyDay {
  day: DayOfWeek;
  enabled: boolean;
  ranges: TimeRange[];
}

export type DateOverrideKind = "unavailable" | "custom";

export interface DateOverride {
  /** Calendar date in the host's timezone, "yyyy-MM-dd". */
  date: string;
  kind: DateOverrideKind;
  /** Only used when kind is "custom". */
  ranges: TimeRange[];
}

export interface Availability {
  timezone: string;
  /** Always seven entries, Sunday to Saturday. */
  weekly: WeeklyDay[];
  overrides: DateOverride[];
}
