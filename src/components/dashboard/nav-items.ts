import { CalendarClock, CalendarDays, Clock4, Palette, Plug, Puzzle, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard/event-types", label: "Event Types", icon: CalendarDays },
  { href: "/dashboard/bookings", label: "Scheduled Events", icon: CalendarClock },
  { href: "/dashboard/availability", label: "Availability", icon: Clock4 },
  { href: "/dashboard/integrations", label: "Integrations", icon: Plug },
  { href: "/dashboard/branding", label: "Booking Page Customization", icon: Palette },
  { href: "/dashboard/extension", label: "Browser Extension", icon: Puzzle },
];
