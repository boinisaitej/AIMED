import * as React from "react";
import { cn } from "@/lib/utils";

const urgencyColors: Record<string, string> = {
  routine: "bg-emerald-100 text-emerald-800 border-emerald-200",
  soon: "bg-amber-100 text-amber-800 border-amber-200",
  urgent: "bg-orange-100 text-orange-800 border-orange-200",
  emergency: "bg-red-100 text-red-800 border-red-200",
};

export function Badge({
  className,
  tone,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        tone ? urgencyColors[tone] ?? "bg-secondary text-secondary-foreground" : "bg-secondary text-secondary-foreground",
        className
      )}
      {...props}
    />
  );
}
