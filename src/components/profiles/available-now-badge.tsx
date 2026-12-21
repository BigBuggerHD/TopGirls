"use client";
import { useEffect, useState } from "react";
import { isAvailableNow, type Availability } from "@/lib/availability";
import { cn } from "@/lib/utils";

/**
 * Grüner Punkt „Jetzt verfügbar“ – richtet sich nach den Verfügbarkeitszeiten der Sedcard (deutsche Zeit).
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
  // Schlichter grüner Punkt; Bedeutung als Tooltip und für Screenreader
  return (
    <span role="img" aria-label="Jetzt verfügbar" title="Jetzt verfügbar"
      className={cn("inline-block size-3 shrink-0 rounded-full bg-success shadow-[0_0_10px_2px] shadow-success/60 ring-2 ring-black/50", className)} />
  );
}
