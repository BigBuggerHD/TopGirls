import "server-only";
import sharp, { type Metadata } from "sharp";
import { randomUUID } from "node:crypto";
import { sha256 } from "@/lib/crypto";
import { storage } from "@/lib/storage";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp"]);

export class UploadError extends Error {}

/** Prüft die Magic Bytes, nicht nur Dateiendung/MIME-Typ des Browsers. */
function sniff(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

/**
 * Sichere Bildverarbeitung:
 *  - Größen- und Formatprüfung (Magic Bytes)
 *  - vollständiges Neu-Encodieren (entfernt EXIF/GPS-Metadaten und eingebettete Inhalte)
 *  - Größenbegrenzung, Vorschaubild
 *  - SHA-256 für Duplikat-/Sperrlistenabgleich
 */
/** Bildausschnitt in Prozent des (gedrehten) Originals – wie ihn der Zuschnitt-Dialog liefert. */
export type CropPct = { x: number; y: number; width: number; height: number };

/** Liest und prüft einen Ausschnitt aus dem Formular (JSON); ungültig → null. */
export function parseCrop(raw: unknown): CropPct | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const c = JSON.parse(raw) as Record<string, unknown>;
    const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : NaN);
    const x = n(c.x), y = n(c.y), width = n(c.width), height = n(c.height);
    if ([x, y, width, height].some(Number.isNaN) || width <= 0 || height <= 0) return null;
    const cl = (v: number) => Math.min(100, Math.max(0, v));
    const cx = cl(x), cy = cl(y);
    return { x: cx, y: cy, width: Math.min(cl(width), 100 - cx), height: Math.min(cl(height), 100 - cy) };
  } catch {
    return null;
  }
}

/** Bildformat: Sedcards hochkant 3:4, Marktplatz-Fotos (Räume) quer 4:3. */
export type ImageShape = "portrait" | "landscape";
const SHAPES = {
  portrait: { main: [1200, 1600], thumb: [480, 640], min: [240, 320] },
  landscape: { main: [1600, 1200], thumb: [640, 480], min: [320, 240] },
} as const;

/** Anzeigebild (max. 1200 × 1600 bzw. quer 1600 × 1200) und Vorschaubild aus dem Original, ggf. mit Ausschnitt. */
async function renderVariants(src: Buffer, crop: CropPct | null, shape: ImageShape = "portrait") {
  const S = SHAPES[shape];
  const meta = await sharp(src).metadata();
  const W = meta.width ?? 0, H = meta.height ?? 0;
  if (crop) {
    const left = Math.round((crop.x / 100) * W), top = Math.round((crop.y / 100) * H);
    const width = Math.min(W - left, Math.round((crop.width / 100) * W)), height = Math.min(H - top, Math.round((crop.height / 100) * H));
    if (width < S.min[0] || height < S.min[1]) throw new UploadError("Der gewählte Ausschnitt ist zu klein. Bitte weniger heranzoomen.");
    const region = { left, top, width, height };
    const main = await sharp(src).extract(region).resize({ width: S.main[0], height: S.main[1], fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    const thumb = await sharp(src).extract(region).resize({ width: S.thumb[0], height: S.thumb[1], fit: "cover" }).webp({ quality: 78 }).toBuffer();
    return { main, thumb };
  }
  const main = await sharp(src).resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  const thumb = await sharp(src).resize({ width: S.thumb[0], height: S.thumb[1], fit: "cover", position: "attention" }).webp({ quality: 78 }).toBuffer();
  return { main, thumb };
}

async function storeVariants(prefix: string, v: Awaited<ReturnType<typeof renderVariants>>) {
  const id = randomUUID();
  const storageKey = `${prefix}/${id}.webp`;
  const thumbKey = `${prefix}/${id}_thumb.webp`;
  await storage().put(storageKey, v.main.data, "image/webp");
  await storage().put(thumbKey, v.thumb, "image/webp");
  return { storageKey, thumbKey, width: v.main.info.width, height: v.main.info.height };
}

/**
 * Sichere Bildverarbeitung:
 *  - Größen- und Formatprüfung (Magic Bytes)
 *  - vollständiges Neu-Encodieren (entfernt EXIF/GPS-Metadaten und eingebettete Inhalte)
 *  - Original (gedreht, max. 2400 px) wird für späteres Neu-Zuschneiden aufbewahrt
 *  - Anzeige- und Vorschaubild aus dem gewählten Ausschnitt (Format 3:4, Marktplatz 4:3)
 *  - SHA-256 für Duplikat-/Sperrlistenabgleich
 */
export async function processAndStoreImage(file: File, prefix: string, crop: CropPct | null = null, shape: ImageShape = "portrait") {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Die Datei ist größer als 10 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  const kind = sniff(input);
  if (!kind || !ALLOWED.has(kind)) throw new UploadError("Nur JPEG-, PNG- oder WebP-Bilder sind erlaubt.");

  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    throw new UploadError("Die Bilddatei ist beschädigt oder ungültig.");
  }
  if (!meta.width || !meta.height || meta.width < 300 || meta.height < 300) {
    throw new UploadError("Das Bild muss mindestens 300 × 300 Pixel groß sein.");
  }

  // Original: Ausrichtung (EXIF) anwenden, Metadaten entfernen, Größe begrenzen
  const original = await sharp(input, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer();
  const variants = await renderVariants(original, crop, shape);
  const stored = await storeVariants(prefix, variants);
  const originalKey = stored.storageKey.replace(/\.webp$/, "_orig.webp");
  await storage().put(originalKey, original, "image/webp");
  return { ...stored, originalKey, crop: crop ?? undefined, sha256: sha256(input) };
}

/** Neuer Ausschnitt aus einem gespeicherten Original: legt neues Anzeige- und Vorschaubild an. */
export async function recropStoredImage(sourceKey: string, prefix: string, crop: CropPct, shape: ImageShape = "portrait") {
  const src = await storage().get(sourceKey);
  if (!src) throw new UploadError("Das Originalbild wurde nicht gefunden.");
  return storeVariants(prefix, await renderVariants(src, crop, shape));
}

/** Private Dokumente (Ausweise etc.): Neu-Encodierung, kein Thumbnail, eigener Präfix. */
export async function storePrivateDocument(file: File, prefix: string) {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("Die Datei ist größer als 10 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  const kind = sniff(input);
  if (!kind) throw new UploadError("Bitte lade ein JPEG-, PNG- oder WebP-Bild des Dokuments hoch.");
  const out = await sharp(input, { limitInputPixels: 40_000_000 }).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const key = `private/${prefix}/${randomUUID()}.jpg`;
  await storage().put(key, out, "image/jpeg");
  return key;
}
