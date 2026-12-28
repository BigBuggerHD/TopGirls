"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Crop, Star, Trash2 } from "lucide-react";
import type { Area } from "react-easy-crop";
import {
  coverListingImageAction, deleteListingImageAction, recropListingImageAction, saveApartmentContactAction, saveApartmentObjectAction,
  uploadListingImageAction, type ApartmentState,
} from "@/actions/marketplace";
import { Field, FormMessage } from "@/components/ui/form";
import { Checkbox, Input, Textarea } from "@/components/ui/input";
import { FancySelect } from "@/components/ui/fancy-select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DropZone } from "@/components/ui/drop-zone";
import { ImageCropDialog, croppedPreview, type CropResult } from "@/components/ui/image-crop-dialog";
import { useUnsavedGuard } from "@/components/ui/unsaved-guard";
import { districtsForCity } from "@/lib/districts";
import { formatPhone } from "@/lib/phone";
import { APARTMENT_NOTES_MAX, APARTMENT_STEPS, BED_SIZES, FEATURE_GROUPS, MAX_LISTING_IMAGES, PETS, RENTAL_TYPES, SMOKING, UNIT_TYPES } from "@/lib/apartment";
import { cn } from "@/lib/utils";

/** Fotos im Querformat 4:3 (Räume). */
const ASPECT = 4 / 3;

export type ApartmentObject = {
  id: string; title: string; description: string; unitType: string | null; rentalTypes: string[]; features: string[];
  bedSize: string | null; pets: string | null; smoking: string | null;
};
export type ApartmentContact = {
  id: string; status: string; city: string; street: string | null; houseNumber: string | null; postalCode: string | null; district: string | null; showAddress: boolean;
  contactPhone: string | null; contactEmail: string | null; whatsappEnabled: boolean; whatsappPhone: string | null; telegramEnabled: boolean; telegramUsername: string | null;
};
export type ListingImage = { id: string; thumb: string; original: string; crop: Area | null };

/** Schritt-Leiste wie bei der Sedcard. Ohne gespeichertes Inserat ist Schritt 2 noch nicht erreichbar. */
export function ApartmentSteps({ step, listingId }: { step: 1 | 2; listingId?: string }) {
  return (
    <ol className="mb-8 flex gap-1 overflow-x-auto pb-2" aria-label="Schritte">
      {APARTMENT_STEPS.map((s, i) => {
        const n = i + 1;
        const on = step === n;
        const cls = cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors", on ? "border-gold bg-gold/10 text-gold" : "border-border text-muted hover:text-foreground");
        const inner = (
          <>
            <span className={cn("flex size-5 items-center justify-center rounded-full text-[10px]", on ? "bg-gold text-background" : "bg-surface-3")}>{n}</span>
            {s}
          </>
        );
        return (
          <li key={s} className="shrink-0">
            {listingId ? (
              <Link href={`/dashboard/marktplatz/${listingId}/bearbeiten?schritt=${n}`} aria-current={on ? "step" : undefined} className={cls}>{inner}</Link>
            ) : (
              <span aria-current={on ? "step" : undefined} aria-disabled={!on} className={cn(cls, !on && "cursor-not-allowed opacity-50 hover:text-muted")} title={on ? undefined : "Erst Schritt 1 speichern"}>{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Unterabschnitt innerhalb eines Schritts (wie bei der Sedcard). */
function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-4 border-t border-border pt-6 first:border-0 first:pt-0">
      <div>
        <h3 className="font-display text-xl text-white">{title}</h3>
        {hint ? <p className="mt-1 text-xs text-subtle">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Ausstattungs-Abschnitt wie „Service“ bei der Sedcard: alle Punkte als anklickbare Felder, „Alle auswählen“. */
function FeatureGroup({ label, options, selected, onToggle, onAll }: {
  label: string; options: { value: string; label: string }[]; selected: Set<string>; onToggle: (v: string, on: boolean) => void; onAll: (on: boolean) => void;
}) {
  const all = options.every((o) => selected.has(o.value));
  return (
    <section className="rounded-xl border border-border bg-surface-2 p-3 sm:p-5" aria-label={label}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h4 className="font-display text-lg text-white">{label}</h4>
        <button type="button" onClick={() => onAll(!all)}
          className="shrink-0 rounded-full border border-border px-3 py-1 text-xs text-muted transition-colors hover:border-gold/60 hover:text-gold">
          {all ? "Alle abwählen" : "Alle auswählen"}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-4">
        {options.map((o) => {
          const on = selected.has(o.value);
          return (
            <label key={o.value} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-[13px] leading-snug transition-colors sm:gap-2.5 sm:px-3 sm:text-sm",
              on ? "border-gold/60 bg-gold/10 text-foreground" : "border-border bg-background-alt/60 text-muted hover:border-border-strong hover:text-foreground")}>
              <Checkbox name="features" value={o.value} checked={on} onChange={(e) => onToggle(o.value, e.target.checked)} />
              <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]" lang="de">{o.label}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

function SaveBar({ busy, state, children }: { busy: string | null; state: ApartmentState; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
      {children}
      {busy ? <span role="status" className="text-sm text-muted">{busy}</span> : null}
      {!busy && state && !state.ok ? <span className="flex items-center gap-1.5 text-sm text-danger"><CircleAlert className="size-4" /> {state.message ?? "Bitte prüfe deine Eingaben."}</span> : null}
    </div>
  );
}

const sameStepLink = (url: URL) => url.pathname === window.location.pathname;

/**
 * Schritt 1 „Objekt“: Name, Einzel-Apartment/mehrere Zimmer, Vermietungsart, Ausstattung, Fotos, Sonstiges.
 * Speichern legt das Inserat (als Entwurf) an bzw. ändert es; danach werden neue Fotos einzeln hochgeladen.
 */
export function ApartmentObjectStep({ listing, images }: { listing?: ApartmentObject; images: ListingImage[] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [listingId, setListingId] = useState(listing?.id ?? "");
  const [state, setState] = useState<ApartmentState>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const e = state?.errors ?? {};
  const [features, setFeatures] = useState(() => new Set(listing?.features ?? []));
  const [notes, setNotes] = useState(listing?.description ?? "");

  // Fotos: neu gewählte Dateien (mit Ausschnitt), Warteschlange zum Zuschneiden, Bearbeitung vorhandener Fotos
  const [files, setFiles] = useState<File[]>([]);
  const [crops, setCrops] = useState<Map<File, { pct: Area; preview: string }>>(new Map());
  const [cropQueue, setCropQueue] = useState<{ file: File; isNew: boolean }[]>([]);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [recrop, setRecrop] = useState<ListingImage | null>(null);
  const [recropBusy, setRecropBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [photoMsg, setPhotoMsg] = useState<{ ok: boolean; message: string } | null>(null);
  const current = cropQueue[0] ?? null;
  useEffect(() => {
    if (!current) { setCropSrc(null); return; }
    const url = URL.createObjectURL(current.file);
    setCropSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [current]);

  // Wechsel zu Schritt 2: automatisch speichern; Formular verlassen: Warnung bei nicht gespeicherten Änderungen
  const guard = useUnsavedGuard(form, { result: state, save: () => form.current?.requestSubmit(), autoSave: sameStepLink });
  const free = MAX_LISTING_IMAGES - images.length;

  const pick = (next: File[]) => {
    if (next.length > free) { setPhotoMsg({ ok: false, message: `Es sind maximal ${MAX_LISTING_IMAGES} Fotos pro Inserat erlaubt (noch ${Math.max(free, 0)} frei).` }); next = next.slice(0, Math.max(free, 0)); }
    const added = next.filter((f) => !files.includes(f));
    setFiles(next);
    if (added.length) setCropQueue((q) => [...q, ...added.map((file) => ({ file, isNew: true }))]);
  };
  const applyCrop = async ({ pct, px }: CropResult) => {
    if (!current || !cropSrc) return;
    const preview = await croppedPreview(cropSrc, px, ASPECT);
    setCrops((m) => {
      const n = new Map(m);
      const old = n.get(current.file);
      if (old) URL.revokeObjectURL(old.preview);
      n.set(current.file, { pct, preview });
      return n;
    });
    setCropQueue((q) => q.slice(1));
  };
  const cancelCrop = () => {
    if (current?.isNew) setFiles((list) => list.filter((f) => f !== current.file));
    setCropQueue((q) => q.slice(1));
  };
  const applyRecrop = async ({ pct }: CropResult) => {
    if (!recrop) return;
    setRecropBusy(true);
    const r = await recropListingImageAction(recrop.id, JSON.stringify(pct));
    setRecropBusy(false);
    setPhotoMsg({ ok: !!r?.ok, message: r?.message ?? "Zuschneiden fehlgeschlagen." });
    if (r?.ok) { setRecrop(null); router.refresh(); }
  };
  const imageAction = (fn: (id: string) => Promise<{ ok?: boolean; message?: string } | undefined>, id: string) => startTransition(async () => {
    const r = await fn(id);
    setPhotoMsg({ ok: !!r?.ok, message: r?.message ?? "Fehlgeschlagen." });
    router.refresh();
  });

  async function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    const goNext = (ev.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "next";
    setPhotoMsg(null);
    if (files.length && !consent) { setState({ ok: false, message: "Bitte bestätige die Rechte an den Fotos." }); return; }
    setBusy("Wird gespeichert …");
    const r = await saveApartmentObjectAction(undefined, new FormData(ev.currentTarget));
    if (!r?.ok || !r.id) { setBusy(null); setState(r); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const id = r.id;
    setListingId(id);
    // Neue Fotos nacheinander hochladen (das Ergebnis wird erst danach gemeldet, damit nichts mitten im Hochladen wegnavigiert)
    const errors: string[] = [];
    const failed: File[] = [];
    for (const [i, f] of files.entries()) {
      setBusy(`Lade Foto ${i + 1} von ${files.length} hoch …`);
      const pfd = new FormData();
      pfd.set("listingId", id);
      pfd.set("imageConsent", "on");
      pfd.set("image", f);
      const c = crops.get(f);
      if (c) pfd.set("crop", JSON.stringify(c.pct));
      try {
        const u = await uploadListingImageAction(pfd);
        if (!u?.ok) { errors.push(u?.message ?? `${f.name}: Upload fehlgeschlagen.`); failed.push(f); }
      } catch {
        errors.push(`${f.name}: Upload fehlgeschlagen.`);
        failed.push(f);
      }
    }
    setFiles(failed);
    setBusy(null);
    if (errors.length) {
      // Inserat ist gespeichert; erneutes Speichern ändert dasselbe Inserat (versteckte ID) und lädt die übrigen Fotos hoch
      setState({ ok: true, id });
      setPhotoMsg({ ok: false, message: `Gespeichert, aber ${errors.length} Foto(s) nicht hochgeladen: ${errors.join(" ")}` });
      router.refresh();
      return;
    }
    setState({ ok: true, id, message: "Gespeichert." });
    if (goNext || !listing) router.push(`/dashboard/marktplatz/${id}/bearbeiten?schritt=${goNext ? 2 : 1}`);
    else router.refresh();
  }

  const tile = (img: ListingImage, i: number) => (
    <div key={img.id} className="overflow-hidden rounded-lg border border-border bg-surface-2">
      <div className="relative aspect-[4/3]">
        <Image src={img.thumb} alt="" fill className="object-cover" unoptimized />
        {i === 0 ? <span className="absolute left-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-background">Titelbild</span> : null}
      </div>
      <div className="flex items-center gap-1 p-1.5">
        {i > 0 ? (
          <button type="button" onClick={() => imageAction(coverListingImageAction, img.id)} className="flex min-w-0 flex-1 items-center gap-1 truncate rounded px-2 py-1.5 text-left text-xs text-muted hover:bg-surface-3 hover:text-gold">
            <Star className="size-3.5 shrink-0" /> Als Titelbild
          </button>
        ) : <span className="flex-1" />}
        <button type="button" onClick={() => setRecrop(img)} aria-label="Foto zuschneiden" title="Zuschneiden" className="shrink-0 rounded p-1.5 text-muted hover:bg-surface-3 hover:text-gold"><Crop className="size-4" /></button>
        <button type="button" onClick={() => imageAction(deleteListingImageAction, img.id)} aria-label="Foto löschen" title="Löschen" className="shrink-0 rounded p-1.5 text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
      </div>
    </div>
  );

  const cropHint = "Verschiebe das Foto und zoome, bis der Ausschnitt passt. Der Rahmen (Querformat 4:3) zeigt genau, was im Inserat zu sehen ist.";

  return (
    <form ref={form} onSubmit={onSubmit} className="space-y-6" noValidate>
      {guard.dialog}
      <ImageCropDialog src={cropSrc} title="Foto zuschneiden" aspect={ASPECT} description={cropHint}
        initial={current && !current.isNew ? crops.get(current.file)?.pct : null}
        cancelLabel={current?.isNew ? "Foto verwerfen" : "Abbrechen"} onApply={applyCrop} onCancel={cancelCrop} />
      <ImageCropDialog src={recrop?.original ?? null} title="Foto zuschneiden" aspect={ASPECT} description={cropHint} initial={recrop?.crop} busy={recropBusy}
        onApply={applyRecrop} onCancel={() => setRecrop(null)} />
      <FormMessage state={state} />
      {listingId ? <input type="hidden" name="id" value={listingId} /> : null}

      <Part title="Name & Größe">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Name" name="title" errors={e.title} required hint="So erscheint dein Inserat im Marktplatz, z. B. „Apartment Rosa“ oder „Laufhaus Mitte“.">
            <Input id="title" name="title" defaultValue={listing?.title ?? ""} maxLength={100} />
          </Field>
          <Field label="Einzel-Apartment oder mehrere Zimmer" name="unitType" errors={e.unitType} required>
            <FancySelect name="unitType" ariaLabel="Einzel-Apartment oder mehrere Zimmer" placeholder="Bitte wählen" allowEmpty={false} defaultValue={listing?.unitType ?? ""} options={UNIT_TYPES} />
          </Field>
        </div>
      </Part>

      <Part title="Vermietungsart" hint="Mehrfachauswahl möglich. Preise werden individuell vereinbart.">
        <div className="flex flex-wrap gap-2">
          {RENTAL_TYPES.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-full border border-border px-3.5 py-2 text-sm text-muted transition-colors hover:border-border-strong has-[:checked]:border-gold/70 has-[:checked]:bg-gold/10 has-[:checked]:text-foreground">
              <Checkbox name="rentalTypes" value={o.value} defaultChecked={listing?.rentalTypes.includes(o.value)} /> {o.label}
            </label>
          ))}
        </div>
        {e.rentalTypes?.length ? <p className="text-sm text-danger">{e.rentalTypes[0]}</p> : null}
      </Part>

      <Part title="Ausstattung">
        <div className="space-y-4">
          {FEATURE_GROUPS.map((g) => (
            <FeatureGroup key={g.key} label={g.label} options={g.options} selected={features}
              onToggle={(v, on) => setFeatures((s) => { const n = new Set(s); if (on) n.add(v); else n.delete(v); return n; })}
              onAll={(on) => setFeatures((s) => { const n = new Set(s); for (const o of g.options) if (on) n.add(o.value); else n.delete(o.value); return n; })} />
          ))}
        </div>
        <div className="grid gap-5 pt-2 sm:grid-cols-3">
          <Field label="Bettgröße" name="bedSize" errors={e.bedSize}><FancySelect name="bedSize" ariaLabel="Bettgröße" defaultValue={listing?.bedSize ?? ""} options={BED_SIZES} /></Field>
          <Field label="Haustiere erlaubt" name="pets" errors={e.pets}><FancySelect name="pets" ariaLabel="Haustiere erlaubt" defaultValue={listing?.pets ?? ""} options={PETS} /></Field>
          <Field label="Rauchen erlaubt" name="smoking" errors={e.smoking}><FancySelect name="smoking" ariaLabel="Rauchen erlaubt" defaultValue={listing?.smoking ?? ""} options={SMOKING} /></Field>
        </div>
      </Part>

      <Part title="Fotos" hint={`Bis zu ${MAX_LISTING_IMAGES} Fotos im Querformat. Das erste Foto ist das Titelbild im Marktplatz.`}>
        {photoMsg ? <Alert variant={photoMsg.ok ? "success" : "error"}>{photoMsg.message}</Alert> : null}
        <div className="flex justify-end text-xs text-subtle">{images.length + files.length} von {MAX_LISTING_IMAGES} Fotos</div>
        {images.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{images.map(tile)}</div> : null}
        {free > 0 ? (
          <DropZone label="Fotos hochladen" multiple files={files} onChange={pick} onErrors={(errs) => setPhotoMsg(errs.length ? { ok: false, message: errs.join(" ") } : null)} disabled={!!busy}
            aspect="aspect-[4/3]" previewOf={(f) => crops.get(f)?.preview} onEdit={(file) => setCropQueue((q) => [...q, { file, isNew: false }])}
            hint="Mehrere Fotos gleichzeitig möglich – JPEG, PNG oder WebP, max. 10 MB je Foto" />
        ) : null}
        {files.length ? (
          <label className="flex items-start gap-3 rounded-lg border border-border bg-background-alt p-4 text-sm">
            <Checkbox checked={consent} onChange={(ev) => setConsent(ev.target.checked)} className="mt-0.5" />
            <span>Ich bestätige, dass ich alle Rechte an den Fotos besitze und darauf keine Personen erkennbar sind, die nicht zugestimmt haben.</span>
          </label>
        ) : null}
        <p className="text-xs text-subtle">Metadaten (z. B. GPS-Standort) werden automatisch entfernt. Neue Fotos werden beim Speichern hochgeladen.</p>
      </Part>

      <Part title="Sonstiges">
        <Field label="Weitere Informationen (optional)" name="description" errors={e.description}
          hint="Keine Telefonnummern, E-Mail-Adressen oder Adressen – dafür gibt es Schritt 2.">
          <Textarea id="description" name="description" rows={6} maxLength={APARTMENT_NOTES_MAX} value={notes} onChange={(ev) => setNotes(ev.target.value)} />
        </Field>
        <p className={cn("text-right text-xs", notes.length >= APARTMENT_NOTES_MAX ? "text-warning" : "text-subtle")}>{notes.length} / {APARTMENT_NOTES_MAX} Zeichen</p>
      </Part>

      <SaveBar busy={busy} state={state}>
        <Button type="submit" variant="outline" value="save" disabled={!!busy}>Speichern</Button>
        <Button type="submit" value="next" disabled={!!busy}>Speichern & weiter</Button>
      </SaveBar>
    </form>
  );
}

/**
 * Schritt 2 „Adresse & Kontaktdaten“. Entwurf oder abgelaufen: „Inserat veröffentlichen“ (ohne Prüfung sofort online).
 */
export function ApartmentContactStep({ listing }: { listing: ApartmentContact }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<ApartmentState>(undefined);
  const [busy, setBusy] = useState<string | null>(null);
  const e = state?.errors ?? {};
  const [city, setCity] = useState(listing.city);
  const [district, setDistrict] = useState(listing.district ?? "");
  const [showAddress, setShowAddress] = useState(listing.showAddress);
  const [whatsapp, setWhatsapp] = useState(listing.whatsappEnabled);
  const [telegram, setTelegram] = useState(listing.telegramEnabled);
  const districts = districtsForCity(city);
  const online = listing.status === "PUBLISHED";
  const guard = useUnsavedGuard(form, { result: state, save: () => form.current?.requestSubmit(), autoSave: sameStepLink });

  async function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    setBusy(online ? "Wird gespeichert …" : "Wird veröffentlicht …");
    const r = await saveApartmentContactAction(undefined, new FormData(ev.currentTarget));
    setBusy(null);
    setState(r);
    if (!r?.ok) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    if (!online) router.push(`/dashboard/marktplatz/${listing.id}?gespeichert=1`);
    else router.refresh();
  }

  return (
    <form ref={form} onSubmit={onSubmit} className="space-y-6" noValidate>
      {guard.dialog}
      <FormMessage state={state} />
      <input type="hidden" name="id" value={listing.id} />

      <Part title="Adresse">
        <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-4 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-5">
          <Field label="Straße" name="street" errors={e.street} required>
            <Input id="street" name="street" autoComplete="address-line1" defaultValue={listing.street ?? ""} maxLength={80} />
          </Field>
          <Field label="Hausnr." name="houseNumber" errors={e.houseNumber} required>
            <Input id="houseNumber" name="houseNumber" defaultValue={listing.houseNumber ?? ""} maxLength={10} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
          <Field label="PLZ" name="postalCode" errors={e.postalCode} required>
            <Input id="postalCode" name="postalCode" autoComplete="postal-code" defaultValue={listing.postalCode ?? ""} inputMode="numeric" maxLength={5} />
          </Field>
          <Field label="Stadt" name="city" errors={e.city} required>
            <Input id="city" name="city" autoComplete="address-level2" value={city} onChange={(ev) => setCity(ev.target.value)} maxLength={80} />
          </Field>
          <div className="col-span-2 sm:col-span-1">
            <Field label="Bezirk" name="district" errors={e.district}>
              {districts ? (
                <FancySelect key={`d-${city.trim().toLowerCase()}`} name="district" ariaLabel="Bezirk" placeholder="Bezirk wählen" defaultValue={districts.includes(district) ? district : ""}
                  onChange={setDistrict} options={districts.map((d) => ({ value: d, label: d }))} />
              ) : (
                <Input id="district" name="district" value={district} onChange={(ev) => setDistrict(ev.target.value)} maxLength={80} />
              )}
            </Field>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="showAddress" name="showAddress" checked={showAddress} onChange={setShowAddress} label="Adresse anzeigen" />
          <label htmlFor="showAddress" className="text-sm font-medium text-foreground">Adresse anzeigen: <span className={showAddress ? "text-gold" : "text-muted"}>{showAddress ? "Ja" : "Nein"}</span></label>
        </div>
        <p className="text-xs text-subtle">
          {showAddress ? "Straße, Hausnummer, PLZ, Stadt und Bezirk sind im Inserat sichtbar." : "Im Inserat sind nur Bezirk, PLZ und Stadt sichtbar – Straße und Hausnummer bleiben verborgen."}
        </p>
      </Part>

      <Part title="Kontaktdaten" hint="Mindestens ein Kontaktweg ist nötig.">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <Field label="Telefonnummer" name="contactPhone" errors={e.contactPhone}>
              <Input id="contactPhone" name="contactPhone" type="tel" autoComplete="tel" placeholder="z. B. 0151 1234567" defaultValue={listing.contactPhone ? formatPhone(listing.contactPhone) : ""} maxLength={30} />
            </Field>
            <Field label="E-Mail (optional)" name="contactEmail" errors={e.contactEmail}>
              <Input id="contactEmail" name="contactEmail" type="email" autoComplete="email" defaultValue={listing.contactEmail ?? ""} maxLength={200} />
            </Field>
          </div>
          <div className="min-w-0 space-y-3">
            <div className="space-y-1.5">
              <Label>Messenger</Label>
              <div className="flex h-10 flex-wrap items-center gap-x-8 gap-y-2 text-sm">
                <label className="flex items-center gap-2"><Checkbox name="whatsappEnabled" checked={whatsapp} onChange={(ev) => setWhatsapp(ev.target.checked)} /> WhatsApp</label>
                <label className="flex items-center gap-2"><Checkbox name="telegramEnabled" checked={telegram} onChange={(ev) => setTelegram(ev.target.checked)} /> Telegram</label>
              </div>
            </div>
            {whatsapp ? (
              <Field label="Eigene WhatsApp-Nummer (optional)" name="whatsappPhone" errors={e.whatsappPhone} hint="Leer = WhatsApp über die Telefonnummer.">
                <Input id="whatsappPhone" name="whatsappPhone" type="tel" placeholder="z. B. 0160 1234567" defaultValue={listing.whatsappPhone ? formatPhone(listing.whatsappPhone) : ""} maxLength={30} autoComplete="off" />
              </Field>
            ) : null}
            {telegram ? (
              <Field label="Telegram-Benutzername (empfohlen)" name="telegramUsername" errors={e.telegramUsername} hint="Mit Benutzername öffnet der Telegram-Button immer deinen Chat.">
                <Input id="telegramUsername" name="telegramUsername" placeholder="@benutzername" defaultValue={listing.telegramUsername ? `@${listing.telegramUsername}` : ""} maxLength={60} autoComplete="off" />
              </Field>
            ) : null}
          </div>
        </div>
      </Part>

      <SaveBar busy={busy} state={state}>
        <Button type="submit" disabled={!!busy}>{online ? "Speichern" : "Inserat veröffentlichen"}</Button>
      </SaveBar>
      {!online ? <p className="text-xs text-subtle">Dein Inserat ist danach sofort online und für angemeldete Mitglieder im Marktplatz sichtbar.</p> : null}
    </form>
  );
}
