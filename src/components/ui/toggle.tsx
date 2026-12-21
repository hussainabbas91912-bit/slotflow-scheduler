"use client";

import { cn } from "@/lib/utils";

interface ToggleProps {
  checked: boolean;
  onChange(next: boolean): void;
  label: string;
  /** Hide the label visually but keep it for screen readers. */
  srOnlyLabel?: boolean;
  disabled?: boolean;
  size?: "sm" | "md";
}

/** Flat on/off switch. Orange when on. */
export function Toggle({ checked, onChange, label, srOnlyLabel, disabled, size = "md" }: ToggleProps) {
  const sm = size === "sm";
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-sm", disabled && "opacity-50")}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:cursor-not-allowed",
          sm ? "h-5 w-9" : "h-6 w-11",
          checked ? "border-accent bg-accent" : "border-line-strong bg-cream-deep",
        )}
      >
        <span
          className={cn(
            "inline-block rounded-full bg-white transition-transform",
            sm ? "size-3.5" : "size-4",
            checked ? (sm ? "translate-x-[17px]" : "translate-x-[23px]") : "translate-x-[3px]",
          )}
        />
      </button>
      {!srOnlyLabel && (
        <span className="cursor-pointer text-ink" onClick={() => !disabled && onChange(!checked)}>
          {label}
        </span>
      )}
    </span>
  );
}
