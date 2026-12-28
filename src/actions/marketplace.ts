"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, requireUser } from "@/lib/auth/session";
import { apartmentContactSchema, apartmentObjectSchema, listingSchema, parseEuroToCents, zodErrors, type ActionState } from "@/lib/validation";
import { checkContent } from "@/lib/content-filter";
import { rateLimit } from "@/lib/rate-limit";
import { isStaff } from "@/lib/rbac";
import { getSettings } from "@/lib/settings";
import { audit } from "@/lib/audit";
import { checkAddress } from "@/lib/geocode";
import { normalizePhone } from "@/lib/phone";
import { normalizeTelegramUsername } from "@/lib/messenger";
import { storage } from "@/lib/storage";
import { parseCrop, processAndStoreImage, recropStoredImage, UploadError } from "@/lib/storage/images";
import { ALL_FEATURES, APARTMENT_CATEGORY_SLUG, MAX_LISTING_IMAGES, RENTAL_TYPES, pickKnown } from "@/lib/apartment";

export async function saveListingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePermission("marketplace.post");
  if (!user.emailVerifiedAt) return { ok: false, message: "Bitte bestätige zuerst deine E-Mail-Adresse." };
  if (!rateLimit(`listing:${user.id}`, 20, 60 * 60_000).ok) return { ok: false, message: "Zu viele Inserate in kurzer Zeit." };
  const parsed = listingSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const cat = await db.marketplaceCategory.findFirst({ where: { id: d.categoryId, active: true } });
  if (!cat) return { ok: false, errors: { categoryId: ["Ungültige Kategorie."] } };
  if (cat.slug === APARTMENT_CATEGORY_SLUG) return { ok: false, errors: { categoryId: ["Apartments bitte über das Apartment-Formular inserieren."] } };
  // Personenbezogene Daten Dritter im Fließtext verhindern (Kontaktdaten gehören in die Kontaktfelder)
  const filter = checkContent(`${d.title}\n${d.description}`);
  const id = String(fd.get("id") ?? "");
  const data = {
    categoryId: cat.id, title: d.title, description: d.description, city: d.city, priceCents: parseEuroToCents(d.price), priceUnit: d.priceUnit,
    contactEmail: d.contactEmail ?? null, contactPhone: d.contactPhone ?? null, status: "PENDING_REVIEW" as const,
    moderationNote: filter.flagged ? `Automatischer Hinweis: ${filter.reasons.join(", ")}` : null,
  };
  if (id) {
    const existing = await db.marketplaceListing.findFirst({ where: { id, ownerId: user.id } });
    if (!existing || existing.status === "REMOVED") return { ok: false, message: "Inserat nicht gefunden." };
    // Einmal geprüft bleibt geprüft: veröffentlichte Inserate bleiben online – außer der Inhaltsfilter schlägt an
    const keepPublished = existing.status === "PUBLISHED" && !filter.flagged;
    await db.marketplaceListing.update({ where: { id }, data: keepPublished ? { ...data, status: "PUBLISHED" } : data });
    revalidatePath("/dashboard/marktplatz", "layout");
    if (keepPublished) redirect(`/dashboard/marktplatz/${id}?gespeichert=1`);
  } else {
    await db.marketplaceListing.create({ data: { ...data, ownerId: user.id } });
  }
  revalidatePath("/dashboard/marktplatz", "layout");
  redirect("/dashboard/marktplatz/meine?gespeichert=1");
}

export async function deleteListingAction(fd: FormData) {
  const user = await requirePermission("marketplace.post");
  const id = String(fd.get("id"));
  const images = await db.marketplaceImage.findMany({ where: { listing: { id, ownerId: user.id } } });
  const { count } = await db.marketplaceListing.deleteMany({ where: { id, ownerId: user.id } });
  if (count) await deleteImageFiles(images);
  revalidatePath("/dashboard/marktplatz", "layout");
}

async function deleteImageFiles(images: { storageKey: string; thumbKey: string; originalKey: string | null }[]) {
  for (const k of images.flatMap((i) => [i.storageKey, i.thumbKey, i.originalKey])) if (k) await storage().delete(k).catch(() => {});
}

// ─────────────────────────────────────────────────────────────
// Apartmentvermietung: eigenes Formular, ohne Prüfung sofort online
// ─────────────────────────────────────────────────────────────

export type ApartmentState = (NonNullable<ActionState> & { id?: string }) | undefined;
const invalid = (errors: Record<string, string[]>): ApartmentState => ({ ok: false, message: "Bitte prüfe deine Eingaben.", errors });

/**
 * Schritt 1 „Objekt“: Name, Einzel-Apartment/mehrere Zimmer, Vermietungsart, Ausstattung, Sonstiges.
 * Neues Inserat: wird als Entwurf angelegt (online erst nach Schritt 2). Gibt die ID zurück, damit der Browser danach die Fotos hochlädt.
 */
export async function saveApartmentObjectAction(_: ActionState, fd: FormData): Promise<ApartmentState> {
  const user = await requirePermission("marketplace.post");
  if (!user.emailVerifiedAt) return { ok: false, message: "Bitte bestätige zuerst deine E-Mail-Adresse." };
  if (!rateLimit(`listing:${user.id}`, 60, 60 * 60_000).ok) return { ok: false, message: "Zu viele Änderungen in kurzer Zeit. Bitte versuche es später erneut." };
  const parsed = apartmentObjectSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const rentalTypes = pickKnown(RENTAL_TYPES, fd.getAll("rentalTypes").map(String));
  if (!rentalTypes.length) return invalid({ rentalTypes: ["Bitte wähle mindestens eine Vermietungsart."] });
  const features = pickKnown(ALL_FEATURES, fd.getAll("features").map(String));
  // Kontaktdaten und Adressen gehören in Schritt 2, nicht in Name oder Freitext
  const text = checkContent(`${d.title}\n${d.description}`);
  if (text.flagged) return { ok: false, message: `Bitte entferne aus Name und „Sonstiges“: ${text.reasons.join(", ")}. Dafür gibt es Schritt 2 „Adresse & Kontaktdaten“.` };

  const id = String(fd.get("id") ?? "");
  const existing = id ? await db.marketplaceListing.findFirst({ where: { id, ownerId: user.id } }) : null;
  if (id && (!existing || existing.status === "REMOVED")) return { ok: false, message: "Inserat nicht gefunden." };
  const data = {
    title: d.title, description: d.description, unitType: d.unitType, rentalTypes, features,
    bedSize: d.bedSize ?? null, pets: d.pets ?? null, smoking: d.smoking ?? null,
    priceCents: null, priceUnit: null, moderationNote: null, // Preise werden individuell vereinbart
  };
  let listingId: string;
  if (existing) {
    await db.marketplaceListing.update({ where: { id: existing.id }, data });
    listingId = existing.id;
  } else {
    const cat = await db.marketplaceCategory.findFirst({ where: { slug: APARTMENT_CATEGORY_SLUG } });
    if (!cat) return { ok: false, message: "Die Kategorie Apartmentvermietung ist nicht verfügbar." };
    listingId = (await db.marketplaceListing.create({ data: { ...data, categoryId: cat.id, ownerId: user.id, city: "", status: "DRAFT" } })).id;
  }
  await audit(user.id, existing ? "listing.apartment.update" : "listing.apartment.create", { type: "MarketplaceListing", id: listingId });
  revalidatePath("/dashboard/marktplatz", "layout");
  return { ok: true, id: listingId, message: "Gespeichert." };
}

/**
 * Schritt 2 „Adresse & Kontaktdaten“. Keine Prüfung durch das Team: Entwürfe und abgelaufene Inserate
 * gehen hier sofort (wieder) online, Laufzeit laut Einstellungen; veröffentlichte bleiben online.
 */
export async function saveApartmentContactAction(_: ActionState, fd: FormData): Promise<ApartmentState> {
  const user = await requirePermission("marketplace.post");
  if (!user.emailVerifiedAt) return { ok: false, message: "Bitte bestätige zuerst deine E-Mail-Adresse." };
  if (!rateLimit(`listing:${user.id}`, 60, 60 * 60_000).ok) return { ok: false, message: "Zu viele Änderungen in kurzer Zeit. Bitte versuche es später erneut." };
  const existing = await db.marketplaceListing.findFirst({ where: { id: String(fd.get("id") ?? ""), ownerId: user.id, category: { slug: APARTMENT_CATEGORY_SLUG } } });
  if (!existing || existing.status === "REMOVED") return { ok: false, message: "Inserat nicht gefunden." };
  const parsed = apartmentContactSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  // Kontakt: Nummern prüfen, mindestens ein Weg muss funktionieren
  const phone = d.contactPhone ? normalizePhone(d.contactPhone) : null;
  if (d.contactPhone && !phone) return invalid({ contactPhone: ["Ungültige Telefonnummer, z. B. 0151 1234567 oder +49 151 1234567."] });
  const whatsappEnabled = d.whatsappEnabled === "on";
  const waPhone = whatsappEnabled && d.whatsappPhone ? normalizePhone(d.whatsappPhone) : null;
  if (whatsappEnabled && d.whatsappPhone && !waPhone) return invalid({ whatsappPhone: ["Ungültige Nummer, z. B. 0151 1234567 oder +49 151 1234567."] });
  if (whatsappEnabled && !phone && !waPhone) return invalid({ whatsappPhone: ["Für WhatsApp bitte eine Telefon- oder WhatsApp-Nummer angeben."] });
  const telegramEnabled = d.telegramEnabled === "on";
  const tgUser = telegramEnabled ? normalizeTelegramUsername(d.telegramUsername ?? "") : "";
  if (tgUser === null) return invalid({ telegramUsername: ["Ungültiger Benutzername (5–32 Zeichen: Buchstaben, Ziffern, _)."] });
  if (telegramEnabled && !tgUser && !phone) return invalid({ telegramUsername: ["Für Telegram bitte Benutzername oder Telefonnummer angeben."] });
  if (!phone && !whatsappEnabled && !telegramEnabled && !d.contactEmail) {
    return invalid({ contactPhone: ["Bitte gib mindestens einen Kontaktweg an (Telefon, WhatsApp, Telegram oder E-Mail)."] });
  }

  // Gibt es die Adresse? Nur prüfen, wenn sie neu ist oder geändert wurde.
  const addressChanged = d.street !== existing.street || d.houseNumber !== existing.houseNumber || d.postalCode !== existing.postalCode || d.city !== existing.city;
  if (addressChanged) {
    const check = await checkAddress({ street: d.street, houseNumber: d.houseNumber, postalCode: d.postalCode, city: d.city });
    if (check.status === "not_found") return { ok: false, message: "Diese Adresse haben wir nicht gefunden. Bitte prüfe Straße, PLZ und Stadt.", errors: { [check.field]: [check.message] } };
  }

  const data = {
    street: d.street, houseNumber: d.houseNumber, postalCode: d.postalCode, city: d.city, district: d.district, showAddress: d.showAddress === "on",
    contactPhone: phone, contactEmail: d.contactEmail ?? null,
    whatsappEnabled, whatsappPhone: waPhone && waPhone !== phone ? waPhone : null,
    telegramEnabled, telegramUsername: tgUser || null,
  };
  const settings = await getSettings();
  const goLive = existing.status === "PUBLISHED" ? {} : { status: "PUBLISHED" as const, publishedAt: new Date(), expiresAt: new Date(Date.now() + settings.listingDurationDays * 86_400_000) };
  await db.marketplaceListing.update({ where: { id: existing.id }, data: { ...data, ...goLive } });
  if (existing.status !== "PUBLISHED") await audit(user.id, "listing.apartment.publish", { type: "MarketplaceListing", id: existing.id });
  revalidatePath("/dashboard/marktplatz", "layout");
  return { ok: true, id: existing.id, message: existing.status === "PUBLISHED" ? "Gespeichert." : "Dein Inserat ist jetzt online." };
}

async function ownedListingImage(imageId: string) {
  const user = await requireUser();
  const img = await db.marketplaceImage.findUnique({ where: { id: imageId }, include: { listing: { select: { ownerId: true } } } });
  if (!img || (img.listing.ownerId !== user.id && !isStaff(user.role))) return null;
  return { user, img };
}

/** Ein Foto zum Inserat hochladen (Format 4:3, optional mit Ausschnitt). Ohne Prüfung sofort sichtbar. */
export async function uploadListingImageAction(fd: FormData): Promise<ActionState> {
  const user = await requirePermission("marketplace.post");
  const listing = await db.marketplaceListing.findFirst({ where: { id: String(fd.get("listingId")), ownerId: user.id }, include: { _count: { select: { images: true } } } });
  if (!listing || listing.status === "REMOVED") return { ok: false, message: "Inserat nicht gefunden." };
  if (!rateLimit(`upload:${user.id}`, 60, 60 * 60_000).ok) return { ok: false, message: "Upload-Limit erreicht. Bitte versuche es später erneut." };
  if (fd.get("imageConsent") !== "on") return { ok: false, message: "Bitte bestätige die Rechte an den Fotos." };
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Keine Datei ausgewählt." };
  if (listing._count.images >= MAX_LISTING_IMAGES) return { ok: false, message: `${file.name}: Es sind maximal ${MAX_LISTING_IMAGES} Fotos pro Inserat erlaubt.` };
  try {
    const img = await processAndStoreImage(file, `marketplace/${listing.id}`, parseCrop(fd.get("crop")), "landscape");
    const last = await db.marketplaceImage.findFirst({ where: { listingId: listing.id }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    await db.marketplaceImage.create({ data: { ...img, listingId: listing.id, sortOrder: (last?.sortOrder ?? -1) + 1 } });
  } catch (e) {
    return { ok: false, message: `${file.name}: ${e instanceof UploadError ? e.message : "Upload fehlgeschlagen."}` };
  }
  revalidatePath(`/dashboard/marktplatz/${listing.id}`);
  return { ok: true, message: "Hochgeladen." };
}

/** Vorhandenes Foto neu zuschneiden (Ausschnitt aus dem gespeicherten Original). */
export async function recropListingImageAction(imageId: string, rawCrop: string): Promise<ActionState> {
  const o = await ownedListingImage(imageId);
  if (!o) return { ok: false, message: "Foto nicht gefunden." };
  const crop = parseCrop(rawCrop);
  if (!crop) return { ok: false, message: "Ungültiger Ausschnitt." };
  if (!rateLimit(`recrop:${o.user.id}`, 60, 60 * 60_000).ok) return { ok: false, message: "Zu viele Änderungen. Bitte versuche es später erneut." };
  const { img } = o;
  const sourceKey = img.originalKey ?? img.storageKey;
  try {
    const next = await recropStoredImage(sourceKey, `marketplace/${img.listingId}`, crop, "landscape");
    await db.marketplaceImage.update({ where: { id: img.id }, data: { ...next, originalKey: sourceKey, crop } });
  } catch (e) {
    return { ok: false, message: e instanceof UploadError ? e.message : "Zuschneiden fehlgeschlagen." };
  }
  if (img.storageKey !== sourceKey) await storage().delete(img.storageKey).catch(() => {});
  await storage().delete(img.thumbKey).catch(() => {});
  revalidatePath(`/dashboard/marktplatz/${img.listingId}`);
  return { ok: true, message: "Ausschnitt gespeichert." };
}

export async function deleteListingImageAction(imageId: string): Promise<ActionState> {
  const o = await ownedListingImage(imageId);
  if (!o) return { ok: false, message: "Foto nicht gefunden." };
  await db.marketplaceImage.delete({ where: { id: o.img.id } });
  await deleteImageFiles([o.img]);
  revalidatePath(`/dashboard/marktplatz/${o.img.listingId}`);
  return { ok: true, message: "Foto gelöscht." };
}

/** Foto als Titelbild: wird an die erste Stelle gesetzt, die übrigen behalten ihre Reihenfolge. */
export async function coverListingImageAction(imageId: string): Promise<ActionState> {
  const o = await ownedListingImage(imageId);
  if (!o) return { ok: false, message: "Foto nicht gefunden." };
  const all = await db.marketplaceImage.findMany({ where: { listingId: o.img.listingId }, orderBy: { sortOrder: "asc" }, select: { id: true } });
  const order = [o.img.id, ...all.map((i) => i.id).filter((x) => x !== o.img.id)];
  await db.$transaction(order.map((id, i) => db.marketplaceImage.update({ where: { id }, data: { sortOrder: i } })));
  revalidatePath(`/dashboard/marktplatz/${o.img.listingId}`);
  return { ok: true, message: "Titelbild gesetzt." };
}
