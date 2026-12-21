/* eslint-disable @next/next/no-img-element -- avatar URLs are arbitrary user input in Phase 1 */
"use client";

import { useState } from "react";
import { cn, initials, readableTextOn } from "@/lib/utils";

export function Avatar({
  name,
  src,
  color = "#FF922B",
  className,
}: {
  name: string;
  src?: string;
  color?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = src && failed !== src;
  return (
    <span
      className={cn("inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line font-display font-bold", className)}
      style={showImage ? undefined : { backgroundColor: color, color: readableTextOn(color) }}
    >
      {showImage ? (
        <img src={src} alt={name} className="size-full object-cover" onError={() => setFailed(src)} />
      ) : (
        <span aria-label={name}>{initials(name)}</span>
      )}
    </span>
  );
}
