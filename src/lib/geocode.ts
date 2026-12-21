/**
 * Adressprüfung über OpenStreetMap (Nominatim) – kostenlos, ohne API-Schlüssel.
 *
 * Geprüft wird, ob es die Kombination aus Straße, PLZ und Stadt in Deutschland gibt.
 * Die Hausnummer wird mitgeschickt, ist aber nicht zwingend: Nicht jedes Gebäude ist in
 * OpenStreetMap mit Hausnummer erfasst – sonst würden echte Adressen fälschlich abgelehnt.
 *
 * Ist der Dienst nicht erreichbar, wird nicht blockiert („unavailable“).
 *
 * Konfiguration (.env):
 *  - GEOCODER        "nominatim" (Standard) oder "off" (keine Prüfung)
 *  - NOMINATIM_URL   eigener Nominatim-Server (Standard: öffentlicher Server der OSM Foundation)
 *  - NOMINATIM_EMAIL Kontaktadresse für die Nutzungsrichtlinie des öffentlichen Servers (empfohlen)
 */

export type AddressInput = { street?: string | null; houseNumber?: string | null; postalCode?: string | null; city: string };
export type AddressCheck =
  | { status: "found" }
  | { status: "not_found"; field: "street" | "postalCode" | "city"; message: string }
  | { status: "unavailable" | "skipped" };

type NominatimHit = {
  address?: { road?: string; pedestrian?: string; footway?: string; postcode?: string; city?: string; town?: string; village?: string; municipality?: string; suburb?: string; city_district?: string; county?: string; state?: string };
};

/** Vergleichsform: Kleinbuchstaben, Umlaute/ß ausgeschrieben, „Str.“ = „Straße“, nur Buchstaben/Ziffern. */
export function normalizePlace(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/str\.(?=\s|$|-)/g, "strasse").replace(/str$/g, "strasse")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}
const sameish = (a: string, b: string) => {
  const x = normalizePlace(a), y = normalizePlace(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};

const cache = new Map<string, { at: number; value: AddressCheck }>();
const CACHE_MS = 24 * 60 * 60_000;
let lastRequest = 0;

/** Höchstens eine Anfrage pro Sekunde (Nutzungsrichtlinie des öffentlichen Nominatim-Servers; eigener Server: keine Pause). */
async function throttle() {
  const gap = process.env.NOMINATIM_URL ? 0 : 1100;
  const wait = lastRequest + gap - Date.now();
  lastRequest = Math.max(Date.now(), lastRequest + gap);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

async function search(params: Record<string, string>, fetchImpl: typeof fetch): Promise<NominatimHit[] | null> {
  const base = (process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org").replace(/\/$/, "");
  const q = new URLSearchParams({ ...params, countrycodes: "de", format: "jsonv2", addressdetails: "1", limit: "5", "accept-language": "de" });
  if (process.env.NOMINATIM_EMAIL) q.set("email", process.env.NOMINATIM_EMAIL);
  await throttle();
  try {
    const res = await fetchImpl(`${base}/search?${q}`, {
      headers: { "User-Agent": `TopGirls/1.0 (${process.env.APP_URL || "Adressprüfung"})`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as NominatimHit[]) : null;
  } catch {
    return null;
  }
}

const cityOf = (a: NonNullable<NominatimHit["address"]>) =>
  [a.city, a.town, a.village, a.municipality, a.city_district, a.suburb, a.county, a.state].filter(Boolean) as string[];
const roadOf = (a: NonNullable<NominatimHit["address"]>) => [a.road, a.pedestrian, a.footway].filter(Boolean) as string[];

/**
 * Prüft, ob es die Adresse gibt.
 * - mit Straße: Straße (+ Hausnummer) in der angegebenen PLZ bzw. Stadt
 * - ohne Straße, mit PLZ: PLZ passt zur Stadt
 * - nur Stadt: Stadt/Ort in Deutschland
 */
export async function checkAddress(input: AddressInput, fetchImpl: typeof fetch = fetch): Promise<AddressCheck> {
  if ((process.env.GEOCODER ?? "nominatim") === "off") return { status: "skipped" };
  const street = input.street?.trim() ?? "", house = input.houseNumber?.trim() ?? "", plz = input.postalCode?.trim() ?? "", city = input.city.trim();
  const key = [street, house, plz, city].map(normalizePlace).join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const matches = (h: NominatimHit, opts: { street?: boolean; plz?: boolean }) => {
    const a = h.address ?? {};
    if (opts.plz && plz && a.postcode !== plz) return false;
    if (!cityOf(a).some((c) => sameish(c, city))) return false;
    if (opts.street && !roadOf(a).some((r) => sameish(r, street))) return false;
    return true;
  };
  const full = { street: true, plz: true };

  let result: AddressCheck;
  if (street) {
    // 1. mit Hausnummer, 2. nur Straße (Hausnummer nicht überall erfasst)
    let hits = await search({ street: house ? `${house} ${street}` : street, city, ...(plz ? { postalcode: plz } : {}) }, fetchImpl);
    if (hits && !hits.some((h) => matches(h, full)) && house) hits = await search({ street, city, ...(plz ? { postalcode: plz } : {}) }, fetchImpl);
    if (!hits) return { status: "unavailable" };
    if (hits.some((h) => matches(h, full))) result = { status: "found" };
    else {
      // Woran liegt es? PLZ/Stadt allein prüfen, um die Meldung am richtigen Feld anzuzeigen
      const place = await search({ city, ...(plz ? { postalcode: plz } : {}) }, fetchImpl);
      const placeOk = !!place?.some((h) => matches(h, { plz: true }));
      result = placeOk || !place
        ? { status: "not_found", field: "street", message: `Die Straße „${street}“ gibt es ${plz ? `in ${plz} ` : "in "}${city} nicht. Bitte prüfe die Schreibweise.` }
        : plz
          ? { status: "not_found", field: "postalCode", message: `Die PLZ ${plz} passt nicht zu ${city}.` }
          : { status: "not_found", field: "city", message: `Den Ort „${city}“ haben wir in Deutschland nicht gefunden.` };
    }
  } else {
    const hits = await search({ city, ...(plz ? { postalcode: plz } : {}) }, fetchImpl);
    if (!hits) return { status: "unavailable" };
    if (hits.some((h) => matches(h, { plz: true }))) result = { status: "found" };
    else if (plz) {
      const cityOnly = await search({ city }, fetchImpl);
      result = cityOnly?.some((h) => matches(h, {})) || !cityOnly
        ? { status: "not_found", field: "postalCode", message: `Die PLZ ${plz} passt nicht zu ${city}.` }
        : { status: "not_found", field: "city", message: `Den Ort „${city}“ haben wir in Deutschland nicht gefunden.` };
    } else result = { status: "not_found", field: "city", message: `Den Ort „${city}“ haben wir in Deutschland nicht gefunden.` };
  }
  cache.set(key, { at: Date.now(), value: result });
  return result;
}
