"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Messages a booking page sends to the site that embeds it (see public/embed.js).
 * They never include the invitee's name, email or answers: any site may embed
 * a booking page, so only non-personal details leave the frame.
 */
export type EmbedMessage =
  | { type: "slotflow:page_height"; height: number }
  | { type: "slotflow:page_ready" }
  | { type: "slotflow:time_selected"; startTime: string }
  | {
      type: "slotflow:event_scheduled";
      booking: { id: string; eventTitle: string; startTime: string; endTime: string; timezone: string };
    };

export function isEmbedded(): boolean {
  return typeof window !== "undefined" && window.parent !== window;
}

export function postToParent(message: EmbedMessage): void {
  if (!isEmbedded()) return;
  // The parent's origin is unknown (any site may embed); the payload holds nothing private.
  window.parent.postMessage(message, "*");
}

/**
 * Wraps the booking page in embed mode: transparent page background and the
 * content's height reported to the parent so the iframe can fit it exactly.
 */
export function EmbedFrame({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("sf-embed");
    postToParent({ type: "slotflow:page_ready" });

    const el = ref.current;
    if (!el) return;
    let last = 0;
    const report = () => {
      const height = Math.ceil(el.getBoundingClientRect().height);
      if (height !== last) {
        last = height;
        postToParent({ type: "slotflow:page_height", height });
      }
    };
    const observer = new ResizeObserver(report);
    observer.observe(el);
    report();
    return () => {
      observer.disconnect();
      root.classList.remove("sf-embed");
    };
  }, []);

  return <div ref={ref}>{children}</div>;
}
