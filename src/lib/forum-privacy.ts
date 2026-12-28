/**
 * Datenschutz im Forum (DSGVO: Datenminimierung, Art. 5 Abs. 1 lit. c).
 * Beim Speichern werden personenbezogene Kennungen unkenntlich gemacht – die vollständigen Daten
 * werden nie gespeichert, auch das Team sieht sie nicht:
 *  - Telefonnummern → „xxx xxxx 5678“ (nur die letzten 4 Ziffern bleiben, einheitliche Länge)
 *  - E-Mail-Adressen und Kontodaten (IBAN) → entfernt
 *  - Kfz-Kennzeichen → Ortskennung + letzte 2 Ziffern („S-XX xx34“)
 *  - Hausnummern in Adressen → „Musterstraße x“
 * Namen bleiben erlaubt.
 */

const KIND_ORDER = ["Telefonnummer", "E-Mail-Adresse", "Kontodaten", "Kennzeichen", "Hausnummer"] as const;
export type MaskKind = (typeof KIND_ORDER)[number];

const IBAN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Beginnt mit +, 00 oder 0; Ziffern mit Leerzeichen, / ( ) - dazwischen (keine Punkte/Kommas → keine Daten oder Preise)
const PHONE = /(?<![\w+(])\(?(?:\+|0)[\d\s/()-]{5,24}\d/g;
const PLATE = /\b([A-ZÄÖÜ]{1,3})[- ]([A-Z]{1,2}) ?(\d{1,4})([EH]?)\b/g;
const STREET = /((?:[A-ZÄÖÜ][a-zäöüß]+(?:straße|strasse|str\.|weg|gasse|allee|platz|ring|damm|ufer))|\b(?:Straße|Strasse|Str\.|Weg|Gasse|Allee|Platz|Ring|Damm|Ufer))\s+\d{1,4}(?:\s?[a-zA-Z](?![a-zA-Zäöüß]))?/g;

/** Ersetzt die Kennungen; `kinds` sagt, was verdeckt wurde (für den Hinweis nach dem Absenden). */
export function maskPersonalData(input: string): { text: string; kinds: MaskKind[] } {
  const kinds = new Set<MaskKind>();
  let text = input
    .replace(IBAN, () => { kinds.add("Kontodaten"); return "[Kontodaten entfernt]"; })
    .replace(EMAIL, () => { kinds.add("E-Mail-Adresse"); return "[E-Mail entfernt]"; })
    .replace(PHONE, (m) => {
      const digits = m.replace(/\D/g, "");
      if (digits.length < 7 || digits.length > 15) return m;
      kinds.add("Telefonnummer");
      // Abschließende Leerzeichen gehören nicht zur Nummer
      const trail = /\s*$/.exec(m)?.[0] ?? "";
      return `xxx xxxx ${digits.slice(-4)}${trail}`;
    });
  text = text
    .replace(PLATE, (_m, city: string, _letters: string, num: string, suffix: string) => {
      kinds.add("Kennzeichen");
      return `${city}-XX ${"x".repeat(Math.max(0, num.length - 2))}${num.slice(-2)}${suffix}`;
    })
    .replace(STREET, (_m, street: string) => { kinds.add("Hausnummer"); return `${street} x`; });
  return { text, kinds: KIND_ORDER.filter((k) => kinds.has(k)) };
}

/** Suche in Warnungen: Form, in der die letzten 4 Ziffern einer Nummer gespeichert sind. */
export const maskedPhoneNeedle = (last4: string) => `xxxx ${last4}`;

/** Aufbewahrung von Warnungen: Themen werden 12 Monate nach Erstellung samt Antworten gelöscht. */
export const WARNING_RETENTION_DAYS = 365;
