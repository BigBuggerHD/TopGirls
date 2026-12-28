/**
 * Marktplatz – Apartmentvermietung: Auswahllisten für Formular, Speichern und Anzeige.
 * Gespeichert werden nur die Schlüssel; die Beschriftungen kommen immer von hier.
 */

export const APARTMENT_CATEGORY_SLUG = "apartmentvermietung";

type Opt = { value: string; label: string };

export const OBJECT_TYPES: Opt[] = [
  { value: "massage", label: "Massage" },
  { value: "erotik_massage", label: "Erotik-Massage" },
  { value: "bordell", label: "Bordell" },
  { value: "laufhaus", label: "Laufhaus" },
  { value: "club", label: "Club" },
  { value: "apartments", label: "Apartments" },
];

export const UNIT_TYPES: Opt[] = [
  { value: "einzel", label: "Einzel-Apartment" },
  { value: "mehrere", label: "Mehrere Zimmer (z. B. Laufhaus)" },
];

export const RENTAL_TYPES: Opt[] = [
  { value: "tag", label: "Tagesvermietung" },
  { value: "woche", label: "Wochenvermietung" },
  { value: "monat", label: "Monatsvermietung" },
  { value: "sonstige", label: "Sonstige" },
];

/** Ausstattung als Abschnitte mit Häkchen (wie „Service“ bei der Sedcard). */
export const FEATURE_GROUPS: { key: string; label: string; options: Opt[] }[] = [
  { key: "sicherheit", label: "Sicherheit & Zugang", options: [
    { value: "klingelanlage", label: "Klingelanlage" },
    { value: "tuerspion", label: "Türspion" },
    { value: "kamerasystem", label: "Kamerasystem" },
    { value: "fahrstuhl", label: "Fahrstuhl" },
    { value: "privater_eingang", label: "Privater Eingang" },
  ] },
  { key: "allgemein", label: "Allgemein", options: [
    { value: "wifi", label: "WLAN" },
    { value: "spiegel", label: "Spiegel vorhanden" },
    { value: "klimatisiert", label: "Klimatisiert" },
    { value: "safe", label: "Safe" },
    { value: "balkon", label: "Balkon / Terrasse" },
  ] },
  { key: "service", label: "Service", options: [
    { value: "reinigungsservice", label: "Reinigungsservice" },
    { value: "waescheservice", label: "Wäscheservice" },
    { value: "selber_waschen", label: "Selber waschen" },
  ] },
  { key: "bad", label: "Bad", options: [
    { value: "badezimmer", label: "Badezimmer" },
    { value: "wc", label: "WC" },
    { value: "dusche", label: "Dusche" },
    { value: "handtuecher", label: "Handtücher" },
    { value: "hygiene_kunden", label: "Hygieneartikel für Kunden" },
    { value: "hygiene_frauen", label: "Hygieneartikel für Frauen" },
  ] },
  { key: "kueche", label: "Küche", options: [
    { value: "kueche", label: "Küche" },
    { value: "herd", label: "Herd" },
    { value: "backofen", label: "Backofen" },
    { value: "mikrowelle", label: "Mikrowelle" },
    { value: "wasserkocher", label: "Wasserkocher" },
    { value: "waschmaschine", label: "Waschmaschine" },
    { value: "geschirr", label: "Besteck / Geschirr" },
    { value: "kochutensilien", label: "Kochutensilien" },
  ] },
  { key: "schlafen", label: "Schlafbereich", options: [
    { value: "schlafzimmer", label: "Schlafzimmer" },
    { value: "bettwaesche", label: "Bettwäsche" },
    { value: "wechselbettwaesche", label: "Wechselbettwäsche" },
  ] },
];

export const BED_SIZES: Opt[] = [
  { value: "einzel", label: "Einzelbett (90–100 cm)" },
  { value: "doppel", label: "Doppelbett (140 cm)" },
  { value: "queen", label: "Queensize (160 cm)" },
  { value: "king", label: "Kingsize (180 cm)" },
  { value: "king_xl", label: "Kingsize XL (200 cm)" },
];

export const FLOORS: Opt[] = [
  { value: "souterrain", label: "Souterrain" },
  { value: "eg", label: "Erdgeschoss" },
  { value: "1", label: "1. Etage" },
  { value: "2", label: "2. Etage" },
  { value: "3", label: "3. Etage" },
  { value: "4", label: "4. Etage" },
  { value: "5plus", label: "5. Etage oder höher" },
  { value: "dg", label: "Dachgeschoss" },
];

export const PETS: Opt[] = [
  { value: "ja", label: "Ja" },
  { value: "nein", label: "Nein" },
  { value: "absprache", label: "Nach Absprache" },
];

export const SMOKING: Opt[] = [
  { value: "ja", label: "Ja" },
  { value: "nein", label: "Nein" },
];

export const ALL_FEATURES = FEATURE_GROUPS.flatMap((g) => g.options);

export const MAX_LISTING_IMAGES = 10;
export const APARTMENT_NOTES_MAX = 1000;

/** Beschriftung zu einem gespeicherten Schlüssel (unbekannt → null). */
export function labelOf(list: Opt[], value: string | null | undefined): string | null {
  return list.find((o) => o.value === value)?.label ?? null;
}

/** Nur bekannte Schlüssel übernehmen, Reihenfolge wie in der Liste, ohne Duplikate. */
export function pickKnown(list: Opt[], values: string[]): string[] {
  const set = new Set(values);
  return list.filter((o) => set.has(o.value)).map((o) => o.value);
}
