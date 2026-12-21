import { beforeAll, describe, expect, it } from "vitest";
import { checkAddress, normalizePlace } from "@/lib/geocode";

/** Nachgebildeter Nominatim-Server mit einer kleinen „Adressdatenbank“. */
const DB = [
  { road: "Invalidenstraße", postcode: "10115", city: "Berlin", houses: ["1", "50"] },
  { road: "Friedrichstraße", postcode: "10117", city: "Berlin", houses: ["100"] },
  { road: "Königstraße", postcode: "70173", city: "Stuttgart", houses: [] }, // ohne erfasste Hausnummern
];
const PLACES = [{ postcode: "10115", city: "Berlin" }, { postcode: "10117", city: "Berlin" }, { postcode: "70173", city: "Stuttgart" }];
let calls = 0;
const fakeFetch = (async (url: string) => {
  calls++;
  const q = new URL(url).searchParams;
  const street = q.get("street"), city = q.get("city") ?? "", plz = q.get("postalcode");
  const cityOk = (c: string) => normalizePlace(c) === normalizePlace(city);
  let out: unknown[] = [];
  if (street) {
    const m = /^(\d+\w*)\s+(.*)$/.exec(street);
    const [house, road] = m ? [m[1], m[2]] : [null, street];
    out = DB.filter((r) => normalizePlace(r.road) === normalizePlace(road) && cityOk(r.city) && (!plz || r.postcode === plz) && (!house || r.houses.includes(house)))
      .map((r) => ({ address: { road: r.road, postcode: r.postcode, city: r.city } }));
  } else {
    out = PLACES.filter((p) => cityOk(p.city) && (!plz || p.postcode === plz)).map((p) => ({ address: { postcode: p.postcode, city: p.city } }));
  }
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}) as unknown as typeof fetch;

const check = (street: string, houseNumber: string, postalCode: string, city: string) => checkAddress({ street, houseNumber, postalCode, city }, fakeFetch);

describe("Adressprüfung", () => {
  beforeAll(() => { process.env.NOMINATIM_URL = "http://nominatim.test"; });
  it("vorhandene Adresse wird akzeptiert (auch mit „Str.“)", async () => {
    expect((await check("Invalidenstraße", "1", "10115", "Berlin")).status).toBe("found");
    expect((await check("Friedrichstr.", "100", "10117", "Berlin")).status).toBe("found");
  });
  it("Straße ohne erfasste Hausnummer wird akzeptiert", async () => {
    expect((await check("Königstraße", "12", "70173", "Stuttgart")).status).toBe("found");
  });
  it("erfundene Straße wird abgelehnt – Fehler am Feld Straße", async () => {
    const r = await check("Phantasiestraße", "3", "10115", "Berlin");
    expect(r).toMatchObject({ status: "not_found", field: "street" });
  });
  it("PLZ passt nicht zur Stadt – Fehler am Feld PLZ", async () => {
    const r = await check("Invalidenstraße", "1", "70173", "Berlin");
    expect(r).toMatchObject({ status: "not_found", field: "postalCode" });
    expect(await checkAddress({ postalCode: "70173", city: "Berlin" }, fakeFetch)).toMatchObject({ status: "not_found", field: "postalCode" });
  });
  it("unbekannter Ort – Fehler am Feld Stadt", async () => {
    expect(await checkAddress({ city: "Atlantis" }, fakeFetch)).toMatchObject({ status: "not_found", field: "city" });
  });
  it("Dienst nicht erreichbar – wird nicht blockiert", async () => {
    const down = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect((await checkAddress({ street: "Irgendwo", houseNumber: "1", city: "Hamburg" }, down)).status).toBe("unavailable");
  });
  it("Ergebnisse werden zwischengespeichert", async () => {
    const before = calls;
    await check("Invalidenstraße", "1", "10115", "Berlin");
    expect(calls).toBe(before);
  });
});
