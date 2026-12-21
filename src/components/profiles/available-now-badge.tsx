"use client";
import { useEffect, useState } from "react";
import { isAvailableNow, type Availability } from "@/lib/availability";
import { cn } from "@/lib/utils";

/**
 * „Jetzt verfügbar“ – richtet sich nach den Verfügbarkeitszeiten der Sedcard (deutsche Zeit).
 * Wird erst im Browser berechnet (zeitabhängig) und jede Minute aktualisiert.
 */
export function AvailableNowBadge({ availability, className }: { availability: unknown; className?: string }) {
  const [now, setNow] = useState(false);
  useEffect(() => {
    const check = () => setNow(isAvailableNow(availability as Availability | null));
    check();
    const t = setInterval(check, 60_000);
    return () => clearInterval(t);
  }, [availability]);
  if (!now) return null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-success/90 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-black", className)}>
      <span className="size-1.5 rounded-full bg-black/70" aria-hidden /> Jetzt verfügbar
    </span>
  );
}
