"use client";

import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { cn, copyText } from "@/lib/utils";

export function CopyButton({
  text,
  label = "Copy link",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={async () => setCopied(await copyText(text))}
      className={cn("btn btn-secondary px-3 py-2", copied && "border-success text-success", className)}
      aria-live="polite"
    >
      {copied ? <Check className="size-4" /> : <Link2 className="size-4" />}
      {copied ? "Copied!" : label}
    </button>
  );
}
