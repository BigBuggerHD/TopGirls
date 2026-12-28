import { apartmentContactSchema, apartmentObjectSchema } from "@/lib/validation";
import { ALL_FEATURES, RENTAL_TYPES, pickKnown } from "@/lib/apartment";
import { describe, expect, it } from "vitest";
import { ageFromBirthDate, parseEuroToCents, passwordSchema, registerSchema, reportSchema } from "@/lib/validation";
import { formatDate, formatEuro } from "@/lib/format";
import { safeRedirectPath, slugify } from "@/lib/utils";

const base = { email: "a@b.de", password: "Sicher12345", terms: "on", adult: "on" };

describe("Validierung", () => {
  it("Registrierung braucht nur E-Mail, Passwort und die Pflichtbestätigungen", () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, adult: undefined }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, terms: undefined }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, email: "keine-mail" }).success).toBe(false);
  });
  it("berechnet das Alter korrekt", () => {
    const d = new Date();
    const iso = `${d.getUTCFullYear() - 18}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    expect(ageFromBirthDate(iso)).toBe(18);
  });
  it("prüft Passwortstärke", () => {
    expect(passwordSchema.safeParse("kurz").success).toBe(false);
    expect(passwordSchema.safeParse("nurkleinbuchstaben1").success).toBe(false);
    expect(passwordSchema.safeParse("Gut-Passwort-2026").success).toBe(true);
  });
  it("parst Euro-Beträge", () => {
    expect(parseEuroToCents("12,50")).toBe(1250);
    expect(parseEuroToCents("")).toBeNull();
  });
});

describe("Formatierung & Hilfsfunktionen", () => {
  it("formatiert deutsch", () => {
    expect(formatDate(new Date("2026-03-05T12:00:00Z"))).toBe("05.03.2026");
    expect(formatEuro(123456).replace(/\s/g, " ")).toBe("1.234,56 €");
  });
  it("erzeugt Slugs mit Umlauten", () => expect(slugify("Lotus Studio München")).toBe("lotus-studio-muenchen"));
  it("verhindert Open Redirects", () => {
    expect(safeRedirectPath("//evil.com")).toBe("/");
    expect(safeRedirectPath("https://evil.com")).toBe("/");
    expect(safeRedirectPath("/dashboard")).toBe("/dashboard");
  });
});

describe("Meldungen", () => {
  const base = { targetType: "PROFILE", targetId: "abc", details: "Ausreichend lange Beschreibung." };
  it("erlaubt nur die vier Meldegründe", () => {
    for (const reason of ["NON_CONSENSUAL_IMAGE", "IDENTITY_MISUSE", "SPAM", "OTHER"]) expect(reportSchema.safeParse({ ...base, reason }).success).toBe(true);
    for (const reason of ["MINOR", "COERCION", "FRAUD", "DEFAMATION"]) expect(reportSchema.safeParse({ ...base, reason }).success).toBe(false);
  });
});

describe("Bildausschnitt", async () => {
  const { parseCrop } = await import("@/lib/storage/images");
  it("gültiger Ausschnitt wird übernommen, Werte begrenzt", () => {
    expect(parseCrop(JSON.stringify({ x: 10, y: 5, width: 50, height: 60 }))).toEqual({ x: 10, y: 5, width: 50, height: 60 });
    expect(parseCrop(JSON.stringify({ x: 80, y: -5, width: 50, height: 200 }))).toEqual({ x: 80, y: 0, width: 20, height: 100 });
  });
  it("ungültige Angaben werden ignoriert", () => {
    expect(parseCrop("kaputt")).toBeNull();
    expect(parseCrop(JSON.stringify({ x: 0, y: 0, width: 0, height: 50 }))).toBeNull();
    expect(parseCrop(null)).toBeNull();
  });
});

describe("Apartmentvermietung", () => {
  const obj = { title: "Laufhaus Test", unitType: "mehrere" };
  const adr = { street: "Invalidenstraße", houseNumber: "50", postalCode: "10115", city: "Berlin" };
  it("Schritt 1: gültig, Sonstiges optional", () => {
    const r = apartmentObjectSchema.safeParse(obj);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.description).toBe("");
  });
  it("Schritt 1: Sonstiges höchstens 1000 Zeichen, Auswahlfelder nur bekannte Werte", () => {
    expect(apartmentObjectSchema.safeParse({ ...obj, unitType: "hotel" }).success).toBe(false);
    expect(apartmentObjectSchema.safeParse({ ...obj, description: "x".repeat(1001) }).success).toBe(false);
    expect(apartmentObjectSchema.safeParse({ ...obj, bedSize: "riesig" }).success).toBe(false);
    expect(apartmentObjectSchema.safeParse({ ...obj, bedSize: "", pets: "absprache", smoking: "nein" }).success).toBe(true);
  });
  it("Schritt 2: vollständige Adresse nötig", () => {
    expect(apartmentContactSchema.safeParse(adr).success).toBe(true);
    const r = apartmentContactSchema.safeParse({ ...adr, houseNumber: "", postalCode: "123" });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(r.error.flatten().fieldErrors).sort()).toEqual(["houseNumber", "postalCode"]);
  });
  it("Mehrfachauswahl: nur bekannte Werte, feste Reihenfolge, ohne Duplikate", () => {
    expect(pickKnown(RENTAL_TYPES, ["monat", "x", "tag", "tag"])).toEqual(["tag", "monat"]);
    expect(pickKnown(ALL_FEATURES, ["wifi", "hack"])).toEqual(["wifi"]);
  });
});
