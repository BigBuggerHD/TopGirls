/**
 * Verfügbarkeit je Wochentag (gespeichert als JSON in Profile.availability).
 *  - nicht aktiv            → „nach Absprache“
 *  - mode "time"            → feste Uhrzeit (von – bis)
 *  - mode "allday"          → ganztägig
 *  - mode "arrange"         → Tag verfügbar, Uhrzeit nach Absprache
 * Ältere Einträge ohne `mode` mit active=true werden als feste Uhrzeit gelesen.
 */
export type DayMode = "time" | "allday" | "arrange";
export type DayAvailability = { active?: boolean; mode?: DayMode; from?: string; to?: string };
export type Availability = Record<string, DayAvailability>;

export const BY_ARRANGEMENT = "nach Absprache";

export function dayMode(d: DayAvailability | undefined): DayMode | null {
  if (!d?.active) return null;
  return d.mode ?? "time";
}

export function dayLabel(d: DayAvailability | undefined): string {
  const mode = dayMode(d);
  if (mode === "allday") return "ganztägig";
  if (mode === "arrange") return "Uhrzeit nach Absprache";
  if (mode === "time" && d?.from && d?.to) return `${d.from} – ${d.to} Uhr`;
  return BY_ARRANGEMENT;
}

export function hasAnyAvailability(a: Availability | null | undefined): boolean {
  return !!a && Object.values(a).some((d) => d?.active);
}

const DAY_KEYS = ["mo", "di", "mi", "do", "fr", "sa", "so"] as const;
const toMinutes = (t?: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** Wochentag (Schlüssel wie in WEEKDAYS) und Minuten seit Mitternacht in deutscher Zeit (Europe/Berlin). */
export function berlinNow(date: Date): { day: (typeof DAY_KEYS)[number]; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const idx = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { day: DAY_KEYS[Math.max(0, idx)], minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/**
 * Ist die Sedcard laut Verfügbarkeit JETZT verfügbar?
 * - „ganztägig“: den ganzen Tag
 * - feste Uhrzeit: von–bis; Zeiten über Mitternacht (z. B. 22:00–02:00) reichen in den nächsten Tag
 * - „Uhrzeit nach Absprache“ und „nach Absprache“: nie (keine feste Zeit)
 */
export function isAvailableNow(a: Availability | null | undefined, date = new Date()): boolean {
  if (!a) return false;
  const { day, minutes } = berlinNow(date);
  const i = DAY_KEYS.indexOf(day);
  const today = a[day];
  const yesterday = a[DAY_KEYS[(i + 6) % 7]];
  const mt = dayMode(today);
  if (mt === "allday") return true;
  if (mt === "time") {
    const f = toMinutes(today?.from), t = toMinutes(today?.to);
    if (f != null && t != null) {
      if (t > f ? minutes >= f && minutes < t : minutes >= f) return true;
    }
  }
  if (dayMode(yesterday) === "time") {
    const f = toMinutes(yesterday?.from), t = toMinutes(yesterday?.to);
    if (f != null && t != null && t <= f && minutes < t) return true; // Rest der Nacht von gestern
  }
  return false;
}
