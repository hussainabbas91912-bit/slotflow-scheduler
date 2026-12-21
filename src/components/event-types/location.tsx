import { MapPin, Phone, Video } from "lucide-react";
import type { LocationKind } from "@/types";

export function locationLabel(kind: LocationKind, details?: string): string {
  if (kind === "google_meet") return "Google Meet";
  if (kind === "phone") return details ? `Phone · ${details}` : "Phone call";
  return details || "In person";
}

export function LocationIcon({ kind, className = "size-3.5" }: { kind: LocationKind; className?: string }) {
  if (kind === "google_meet") return <Video className={className} aria-hidden />;
  if (kind === "phone") return <Phone className={className} aria-hidden />;
  return <MapPin className={className} aria-hidden />;
}
