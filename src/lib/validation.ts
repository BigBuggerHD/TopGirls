import { z } from "zod";
import { APARTMENT_NOTES_MAX, BED_SIZES, PETS, SMOKING, UNIT_TYPES } from "@/lib/apartment";

const trimmed = (min: number, max: number, msg?: string) =>
  z.string().trim().min(min, msg ?? `Mindestens ${min} Zeichen.`).max(max, `Höchstens ${max} Zeichen.`);

export const passwordSchema = z
  .string()
  .min(10, "Das Passwort muss mindestens 10 Zeichen lang sein.")
  .max(200, "Das Passwort ist zu lang.")
  .regex(/[a-zäöüß]/, "Mindestens ein Kleinbuchstabe.")
  .regex(/[A-ZÄÖÜ]/, "Mindestens ein Großbuchstabe.")
  .regex(/\d/, "Mindestens eine Ziffer.");

export const emailSchema = z.string().trim().toLowerCase().email("Bitte gib eine gültige E-Mail-Adresse ein.").max(200);

/** Registrierung: nur E-Mail und Passwort sowie die Pflichtbestätigungen (Volljährigkeit, AGB/Datenschutz). */
export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  terms: z.literal("on", { message: "Bitte akzeptiere die AGB und die Datenschutzerklärung." }),
  adult: z.literal("on", { message: "Bitte bestätige, dass du volljährig bist." }),
});

export function ageFromBirthDate(iso: string): number {
  const b = new Date(`${iso}T00:00:00Z`);
  if (isNaN(b.getTime())) return -1;
  const now = new Date();
  let age = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) age--;
  return age;
}

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, "Bitte gib dein Passwort ein.").max(200) });

const optionalText = (max: number) => z.string().trim().max(max, `Höchstens ${max} Zeichen.`).optional().transform((v) => (v ? v : null));

export const profileBasicsSchema = z.object({
  stageName: trimmed(2, 40, "Der Künstlername muss mindestens 2 Zeichen haben."),
  categoryId: z.string().min(1, "Bitte wähle eine Kategorie."),
  headline: optionalText(90),
  age: z.coerce.number().int().min(18, "Das Mindestalter beträgt 18 Jahre.").max(99).optional().or(z.literal("").transform(() => undefined)),
  languages: z.string().trim().max(200).optional(),
  profileType: z.enum(["SINGLE", "DUO"]).default("SINGLE"),
  partnerName: optionalText(40),
  age2: z.coerce.number().int().min(18, "Das Mindestalter beträgt 18 Jahre.").max(99).optional().or(z.literal("").transform(() => undefined)),
});

export const profileDescriptionSchema = z.object({
  headline: optionalText(90),
  description: z.string().trim().min(80, "Die Beschreibung sollte mindestens 80 Zeichen lang sein.").max(5000, "Höchstens 5.000 Zeichen."),
});

const phoneRe = /^\+?[0-9 ()/-]{6,25}$/;
/** Schritt 2 „Kontaktdaten“: Telefonnummer, Messenger, Adresse. */
export const profileContactDataSchema = z.object({
  contactPhone: z.string().trim().max(30).optional(),
  whatsappEnabled: z.literal("on").optional(),
  whatsappPhone: z.string().trim().max(30).optional(),
  telegramEnabled: z.literal("on").optional(),
  telegramUsername: z.string().trim().max(60).optional(),
  street: optionalText(80),
  houseNumber: z.string().trim().max(10, "Höchstens 10 Zeichen.").regex(/^[0-9A-Za-z /-]*$/, "Ungültige Hausnummer.").optional().transform((v) => v || undefined),
  postalCode: z.string().trim().regex(/^\d{5}$/, "Bitte gib eine gültige fünfstellige Postleitzahl an.").optional().or(z.literal("").transform(() => undefined)),
  city: trimmed(2, 80, "Bitte gib eine Stadt an."),
  district: optionalText(80),
  showAddress: z.literal("on").optional(),
  showPhone: z.literal("on").optional(),
});

export const listingSchema = z.object({
  categoryId: z.string().min(1, "Bitte wähle eine Kategorie."),
  title: trimmed(5, 100),
  description: trimmed(30, 5000),
  city: trimmed(2, 80),
  price: z.string().trim().regex(/^\d{1,7}([.,]\d{1,2})?$/, "Ungültiger Preis.").optional().or(z.literal("").transform(() => undefined)),
  priceUnit: optionalText(40),
  contactEmail: z.string().trim().email("Ungültige E-Mail-Adresse.").optional().or(z.literal("").transform(() => undefined)),
  contactPhone: z.string().trim().regex(phoneRe, "Ungültige Telefonnummer.").optional().or(z.literal("").transform(() => undefined)),
});

/** Wert aus einer festen Auswahlliste (Pflicht). */
const oneOf = (list: { value: string }[], msg: string) => z.string({ required_error: msg }).refine((v) => list.some((o) => o.value === v), msg);
/** Wert aus einer festen Auswahlliste (optional; leer = nicht angegeben). */
const optOneOf = (list: { value: string }[]) =>
  z.string().optional().transform((v) => v || undefined).refine((v) => v === undefined || list.some((o) => o.value === v), "Ungültige Auswahl.");

/** Marktplatz – Apartmentvermietung, Schritt 1 „Objekt“ (Vermietungsart und Ausstattung prüft die Aktion separat). */
export const apartmentObjectSchema = z.object({
  title: trimmed(3, 100, "Bitte gib einen Namen an (mind. 3 Zeichen)."),
  unitType: oneOf(UNIT_TYPES, "Bitte wähle, ob Einzel-Apartment oder mehrere Zimmer."),
  description: z.string().trim().max(APARTMENT_NOTES_MAX, `Höchstens ${APARTMENT_NOTES_MAX} Zeichen.`).optional().transform((v) => v ?? ""),
  bedSize: optOneOf(BED_SIZES),
  pets: optOneOf(PETS),
  smoking: optOneOf(SMOKING),
});

/** Marktplatz – Apartmentvermietung, Schritt 2 „Adresse & Kontaktdaten“. */
export const apartmentContactSchema = z.object({
  street: trimmed(2, 80, "Bitte gib die Straße an."),
  houseNumber: z.string().trim().min(1, "Bitte gib die Hausnummer an.").max(10, "Höchstens 10 Zeichen.").regex(/^[0-9A-Za-z /-]*$/, "Ungültige Hausnummer."),
  postalCode: z.string().trim().regex(/^\d{5}$/, "Bitte gib eine gültige fünfstellige Postleitzahl an."),
  city: trimmed(2, 80, "Bitte gib eine Stadt an."),
  district: optionalText(80),
  showAddress: z.literal("on").optional(),
  contactPhone: z.string().trim().max(30).optional(),
  whatsappEnabled: z.literal("on").optional(),
  whatsappPhone: z.string().trim().max(30).optional(),
  telegramEnabled: z.literal("on").optional(),
  telegramUsername: z.string().trim().max(60).optional(),
  contactEmail: z.string().trim().email("Ungültige E-Mail-Adresse.").optional().or(z.literal("").transform(() => undefined)),
});

export const reportSchema = z.object({
  targetType: z.enum(["PROFILE", "IMAGE", "LISTING", "THREAD", "POST", "MESSAGE", "USER", "AD"]),
  targetId: z.string().min(1).max(60),
  // Nur diese Gründe sind meldbar (ältere Gründe bleiben in bestehenden Meldungen lesbar)
  reason: z.enum(["NON_CONSENSUAL_IMAGE", "IDENTITY_MISUSE", "SPAM", "OTHER"], { errorMap: () => ({ message: "Bitte wähle einen Grund." }) }),
  details: trimmed(10, 3000, "Bitte beschreibe den Sachverhalt (mind. 10 Zeichen)."),
  reporterEmail: z.string().trim().email("Ungültige E-Mail-Adresse.").optional().or(z.literal("").transform(() => undefined)),
});

export type FieldErrors = Record<string, string[] | undefined>;
export type ActionState = { ok?: boolean; message?: string; errors?: FieldErrors } | undefined;

export function zodErrors(e: z.ZodError): ActionState {
  return { ok: false, message: "Bitte prüfe deine Eingaben.", errors: e.flatten().fieldErrors as FieldErrors };
}

export function parseEuroToCents(v: string | undefined | null): number | null {
  if (!v) return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}
