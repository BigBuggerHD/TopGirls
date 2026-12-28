import { describe, expect, it } from "vitest";
import { maskPersonalData } from "@/lib/forum-privacy";

const m = (s: string) => maskPersonalData(s).text;

describe("Forum: personenbezogene Daten verdecken", () => {
  it("Telefonnummern in allen üblichen Schreibweisen → nur letzte 4 Ziffern", () => {
    expect(m("Ruft von 0151 2345678 an")).toBe("Ruft von xxx xxxx 5678 an");
    expect(m("+49 151 2345678")).toBe("xxx xxxx 5678");
    expect(m("0049-151-234 56 78!")).toBe("xxx xxxx 5678!");
    expect(m("Nummer: 030/1234567, zahlt nicht")).toBe("Nummer: xxx xxxx 4567, zahlt nicht");
    expect(m("(0151) 23 45 67 89")).toBe("xxx xxxx 6789");
  });
  it("lässt Daten, Uhrzeiten, Preise, PLZ und kurze Zahlen stehen", () => {
    const s = "Am 01.02.2026 um 20:30, 150 € für 1 Stunde, PLZ 01067 Dresden, Zimmer 0 12";
    expect(m(s)).toBe(s);
  });
  it("E-Mail und IBAN werden entfernt", () => {
    expect(m("Mail: max.muster@example.com")).toBe("Mail: [E-Mail entfernt]");
    expect(m("IBAN DE89 3704 0044 0532 0130 00 bitte")).toBe("IBAN [Kontodaten entfernt] bitte");
  });
  it("Kennzeichen: Ortskennung + letzte 2 Ziffern", () => {
    expect(m("fährt S-AB 1234")).toBe("fährt S-XX xx34");
    expect(m("Kennzeichen B XY 12E")).toBe("Kennzeichen B-XX 12E");
  });
  it("Hausnummern in Adressen", () => {
    expect(m("wohnt in der Musterstraße 12 in Berlin")).toBe("wohnt in der Musterstraße x in Berlin");
    expect(m("Lange Straße 7a, Hinterhof")).toBe("Lange Straße x, Hinterhof");
  });
  it("Namen bleiben, bereits verdeckte Texte ändern sich nicht", () => {
    const once = m("Thomas, 0151 2345678, Musterstraße 12");
    expect(once).toBe("Thomas, xxx xxxx 5678, Musterstraße x");
    expect(m(once)).toBe(once);
  });
  it("meldet, was verdeckt wurde", () => {
    expect(maskPersonalData("0151 2345678 und a@b.de").kinds.sort()).toEqual(["E-Mail-Adresse", "Telefonnummer"]);
    expect(maskPersonalData("Alles gut").kinds).toEqual([]);
  });
});
