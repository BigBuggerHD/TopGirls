"use client";
import { useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent } from "./dialog";
import { Button } from "./button";

/** Seitenverhältnis aller Sedcard-Bilder (Vorschaukarten, Banner, Galerie). */
export const IMAGE_ASPECT = 3 / 4;
/** Mindestgröße des Ausschnitts in Pixeln (Server prüft dasselbe; quer vertauscht). */
const MIN_SHORT = 240, MIN_LONG = 320;

export type CropResult = { pct: Area; px: Area };

/**
 * Bild selbst zuschneiden: Ausschnitt verschieben (ziehen) und zoomen (Regler, Mausrad, zwei Finger).
 * Der Rahmen hat das Format 3:4 – genau das ist später auf der Sedcard und in den Vorschaukarten zu sehen.
 */
export function ImageCropDialog({ src, title, initial, busy = false, cancelLabel = "Abbrechen", onApply, onCancel, aspect = IMAGE_ASPECT, description }: {
  src: string | null;
  aspect?: number;
  description?: string;
  title: string;
  initial?: Area | null;
  busy?: boolean;
  cancelLabel?: string;
  onApply: (r: CropResult) => void;
  onCancel: () => void;
}) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<CropResult | null>(null);
  useEffect(() => { setCrop({ x: 0, y: 0 }); setZoom(1); setArea(null); }, [src]);
  const [minW, minH] = aspect >= 1 ? [MIN_LONG, MIN_SHORT] : [MIN_SHORT, MIN_LONG];
  const tooSmall = !!area && (area.px.width < minW || area.px.height < minH);

  return (
    <Dialog open={!!src} onOpenChange={(o) => { if (!o && !busy) onCancel(); }}>
      <DialogContent className="max-w-2xl" title={title} description={description ?? "Verschiebe das Bild und zoome, bis der Ausschnitt passt. Der Rahmen zeigt genau, was auf deiner Sedcard und in den Vorschaukarten zu sehen ist."}>
        {src ? (
          <div className="space-y-4">
            <div className="relative h-[55vh] max-h-[520px] min-h-[280px] overflow-hidden rounded-lg bg-black">
              <Cropper
                key={src}
                image={src}
                crop={crop}
                zoom={zoom}
                minZoom={1}
                maxZoom={4}
                aspect={aspect}
                showGrid
                initialCroppedAreaPercentages={initial ?? undefined}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(pct, px) => setArea({ pct, px })}
                style={{ cropAreaStyle: { border: "2px solid rgba(243,194,198,0.9)", color: "rgba(0,0,0,0.65)" } }}
              />
            </div>
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Verkleinern" onClick={() => setZoom((z) => Math.max(1, z - 0.2))} className="rounded p-1 text-muted hover:text-gold"><ZoomOut className="size-4" /></button>
              <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" className="h-1.5 flex-1 cursor-pointer accent-[var(--color-gold)]" />
              <button type="button" aria-label="Vergrößern" onClick={() => setZoom((z) => Math.min(4, z + 0.2))} className="rounded p-1 text-muted hover:text-gold"><ZoomIn className="size-4" /></button>
            </div>
            {tooSmall ? <p className="text-xs text-danger">Der Ausschnitt ist zu klein für eine gute Qualität. Bitte weniger heranzoomen.</p> : null}
            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>{cancelLabel}</Button>
              <Button type="button" onClick={() => area && onApply(area)} disabled={!area || tooSmall || busy}>
                {busy ? <Loader2 className="animate-spin" /> : null} Übernehmen
              </Button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Vorschau des Ausschnitts im Browser (für noch nicht hochgeladene Bilder). */
export async function croppedPreview(src: string, px: Area, aspect = IMAGE_ASPECT): Promise<string> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  const [w, h] = aspect >= 1 ? [480, 360] : [360, 480];
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(img, px.x, px.y, px.width, px.height, 0, 0, w, h);
  return await new Promise<string>((resolve) => canvas.toBlob((b) => resolve(b ? URL.createObjectURL(b) : src), "image/jpeg", 0.85));
}
