"use client";
import Image from "next/image";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, CircleAlert, Crop, Trash2 } from "lucide-react";
import type { Area } from "react-easy-crop";
import { ImageCropDialog, croppedPreview, type CropResult } from "@/components/ui/image-crop-dialog";
import {
  saveProfileDataAction, saveContactDataAction, saveServiceAction, saveSettingsAction, saveDescriptionAction, saveTimesPricesAction,
  sendPhoneCodeAction, verifyPhoneCodeAction, submitForReviewAction, uploadProfileImageAction, uploadModelConsentAction, recropImageAction,
  type PhoneCodeState,
} from "@/actions/profiles";
import { Field, FormMessage, SubmitButton, useKeepingAction } from "@/components/ui/form";
import { useUnsavedGuard } from "@/components/ui/unsaved-guard";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/input";
import { WEEKDAYS } from "@/lib/labels";
import type { ActionState } from "@/lib/validation";
import type { PriceRow } from "@/lib/prices";
import type { Availability } from "@/lib/availability";
import { AvailabilityEditor, PriceEditor } from "./availability-price-editors";
import { FancySelect } from "@/components/ui/fancy-select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { DropZone } from "@/components/ui/drop-zone";
import { LANGUAGES, MAX_LANGUAGES } from "@/lib/languages";
import { CountryPicker } from "./country-picker";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { districtsForCity } from "@/lib/districts";
import { WHATSAPP_GREETING } from "@/lib/messenger";
import { MEETING_FILTER_KEY, OUTCALL_PLACE_KEY, OUTCALL_VALUE } from "@/lib/meeting";

type Action = (s: ActionState, fd: FormData) => Promise<ActionState>;

function StepForm({ action, profileId, children, last = false }: { action: Action; profileId: string; children: (s: ActionState) => React.ReactNode; last?: boolean }) {
  // Eingaben bleiben bei Fehlern erhalten (kein automatisches Zurücksetzen des Formulars)
  const [state, onSubmit, pending] = useKeepingAction(action);
  // Wechsel zu einem anderen Schritt: automatisch speichern; Assistent verlassen: Warnung bei nicht gespeicherten Änderungen
  const form = useRef<HTMLFormElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const guard = useUnsavedGuard(form, { result: state, save: () => form.current?.requestSubmit(saveButton.current ?? undefined), autoSave: (url) => url.pathname === window.location.pathname });
  return (
    <form ref={form} onSubmit={onSubmit} className="space-y-5" noValidate>
      {guard.dialog}
      <FormMessage state={state} />
      <input type="hidden" name="profileId" value={profileId} />
      {children(state)}
      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <SubmitButton ref={saveButton} variant="outline" pending={pending}>Speichern</SubmitButton>
        {!last ? <SubmitButton name="continue" value="1" pending={pending}>Speichern & weiter</SubmitButton> : null}
      </div>
    </form>
  );
}

type BasicsProfile = { id: string; stageName: string; age: number | null; languages: string[]; categoryId: string; profileType: string; partnerName: string | null; age2: number | null };

/**
 * Schritt 1 „Profildaten“: oben Profiltyp, Kategorie, Name, Alter – darunter die Eigenschaften.
 * Bei „Duo“ erscheint sofort die zweite Person (ohne vorheriges Speichern).
 */
export function ProfileDataStep({ profile, categories, filters, values }: { profile: BasicsProfile; categories: { id: string; name: string; slug: string }[]; filters: FilterDef[]; values: AttrValue[] }) {
  const [duo, setDuo] = useState(profile.profileType === "DUO");
  const [name1, setName1] = useState(profile.stageName === "Neue Sedcard" ? "" : profile.stageName);
  const [name2, setName2] = useState(profile.partnerName ?? "");
  const [categoryId, setCategoryId] = useState(profile.categoryId);
  const categoryChanged = categoryId !== profile.categoryId;

  const valueOf = (filterId: string, person: number) => values.find((v) => v.filterId === filterId && v.person === person);
  const personal = filters.filter((f) => f.perPerson);
  const shared = filters.filter((f) => !f.perPerson);

  /** Ein Eingabefeld; Person 2 erhält das Präfix attr2_. */
  const field = (f: FilterDef, person: 1 | 2) => {
    const v = valueOf(f.id, person);
    const name = `${person === 2 ? "attr2" : "attr"}_${f.key}`;
    const aria = duo && f.perPerson ? `${f.label} (Person ${person})` : f.label;
    if (f.type === "SELECT") {
      return (
        <Field key={name} label={f.label} name={name} hint={f.helpText ?? undefined}>
          <FancySelect name={name} defaultValue={v?.optionIds[0] ?? ""} ariaLabel={aria} options={f.options.map((o) => ({ value: o.id, label: o.label }))} />
        </Field>
      );
    }
    if (f.type === "BOOLEAN") {
      return (
        <Field key={name} label={f.label} name={name}>
          <FancySelect name={name} defaultValue={v?.boolValue == null ? "" : v.boolValue ? "yes" : "no"} ariaLabel={aria} options={[{ value: "yes", label: "Ja" }, { value: "no", label: "Nein" }]} />
        </Field>
      );
    }
    if (f.type === "MULTISELECT") {
      return (
        <fieldset key={name} className="space-y-2 sm:col-span-2">
          <legend className="text-sm font-medium">{f.label}</legend>
          <div className="flex flex-wrap gap-2">
            {f.options.map((o) => (
              <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm has-[:checked]:border-gold has-[:checked]:bg-gold/10 has-[:checked]:text-gold">
                <input type="checkbox" name={name} value={o.id} defaultChecked={v?.optionIds.includes(o.id)} className="sr-only" />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>
      );
    }
    return (
      <Field key={name} label={`${f.label}${f.unit ? ` (${f.unit})` : ""}`} name={name} hint={f.minValue != null && f.maxValue != null ? `${f.minValue}–${f.maxValue}` : undefined}>
        <Input id={name} name={name} type="number" min={f.minValue ?? undefined} max={f.maxValue ?? undefined} defaultValue={v?.numberValue ?? ""} aria-label={aria} />
      </Field>
    );
  };

  return (
    <StepForm action={saveProfileDataAction} profileId={profile.id}>
      {(s) => (
        <div className="space-y-8">
          {/* Grunddaten */}
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Profiltyp" name="profileType" required hint="Duo: zwei Personen mit jeweils eigenen Eigenschaften.">
                <FancySelect name="profileType" allowEmpty={false} defaultValue={profile.profileType} onChange={(v) => setDuo(v === "DUO")} ariaLabel="Profiltyp"
                  options={[{ value: "SINGLE", label: "Einzel" }, { value: "DUO", label: "Duo" }]} />
              </Field>
              <Field label="Kategorie" name="categoryId" errors={s?.errors?.categoryId} required>
                <FancySelect name="categoryId" allowEmpty={false} defaultValue={profile.categoryId} onChange={setCategoryId} ariaLabel="Kategorie" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:gap-5">
              <Field label="Sedcard Name" name="stageName" errors={s?.errors?.stageName} required hint={duo ? "z. B. „Lara & Mia“ – der erste Name gilt für Person 1. Keine bürgerlichen Namen." : "Verwende keinen bürgerlichen Namen."}>
                <Input id="stageName" name="stageName" value={name1} onChange={(e) => setName1(e.target.value)} maxLength={40} />
              </Field>
              <Field label={duo ? "Alter Person 1" : "Alter"} name="age" errors={s?.errors?.age} hint="Mindestens 18.">
                <Input id="age" name="age" type="number" min={18} max={99} defaultValue={profile.age ?? ""} />
              </Field>
            </div>
            {duo ? (
              <div className="grid grid-cols-2 gap-4 sm:gap-5">
                <Field label="Name Person 2" name="partnerName" errors={s?.errors?.partnerName} hint="Künstlername der zweiten Person.">
                  <Input id="partnerName" name="partnerName" value={name2} onChange={(e) => setName2(e.target.value)} maxLength={40} />
                </Field>
                <Field label="Alter Person 2" name="age2" errors={s?.errors?.age2} hint="Mindestens 18.">
                  <Input id="age2" name="age2" type="number" min={18} max={99} defaultValue={profile.age2 ?? ""} />
                </Field>
              </div>
            ) : null}
          </div>

          {/* Eigenschaften */}
          <div className="space-y-5 border-t border-border pt-6">
            <h3 className="font-display text-xl text-white">Eigenschaften</h3>
            {categoryChanged ? (
              <p className="text-sm text-warning">Du hast die Kategorie geändert. Bitte speichere zuerst – danach erscheinen die passenden Eigenschaften.</p>
            ) : filters.length === 0 ? (
              <p className="text-sm text-muted">Für diese Kategorie sind keine Eigenschaften konfiguriert.</p>
            ) : (
              <>
                {duo ? (
                  <div className="grid gap-6 lg:grid-cols-2">
                    {([1, 2] as const).map((person) => {
                      const label = person === 1 ? name1.split("&")[0]?.trim() : name2.trim();
                      return (
                        <section key={person} className="space-y-4 rounded-lg border border-border bg-background-alt p-4">
                          <h4 className="font-display text-lg text-white">Person {person}{label ? ` – ${label}` : ""}</h4>
                          <div className="grid gap-4 sm:grid-cols-2">{personal.map((f) => field(f, person))}</div>
                        </section>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid gap-6 sm:grid-cols-2">{personal.map((f) => field(f, 1))}</div>
                )}
                {shared.length ? <div className="grid gap-6 sm:grid-cols-2">{shared.map((f) => field(f, 1))}</div> : null}
              </>
            )}
          </div>
        </div>
      )}
    </StepForm>
  );
}

/** Schritt 6 „Beschreibung“: Sprachen (höchstens 5), Slogan und Beschreibung. */
export function DescriptionStep({ profile }: { profile: { id: string; description: string; headline: string | null; languages: string[] } }) {
  const [langs, setLangs] = useState<string[]>(profile.languages);
  // Ältere Angaben, die nicht in der Liste stehen, bleiben wählbar
  const options = [...LANGUAGES, ...profile.languages.filter((l) => !(LANGUAGES as readonly string[]).includes(l))];
  const full = langs.length >= MAX_LANGUAGES;
  return (
    <StepForm action={saveDescriptionAction} profileId={profile.id}>
      {(s) => (
        <div className="space-y-6">
          <fieldset className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <legend className="font-display text-xl text-white">Sprachen</legend>
              <span className={cn("text-xs", full ? "text-gold" : "text-subtle")}>{langs.length} von maximal {MAX_LANGUAGES} gewählt</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {options.map((l) => {
                const on = langs.includes(l);
                const locked = !on && full;
                return (
                  <label key={l} className={cn(
                    "flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                    on ? "border-gold/60 bg-gold/10 text-foreground" : "border-border bg-background-alt/60 text-muted",
                    locked ? "cursor-not-allowed opacity-40" : "cursor-pointer hover:border-border-strong hover:text-foreground",
                  )}>
                    <Checkbox name="languages" value={l} checked={on} disabled={locked}
                      onChange={(e) => setLangs((cur) => (e.target.checked ? [...cur, l] : cur.filter((x) => x !== l)))} />
                    {l}
                  </label>
                );
              })}
            </div>
            {s?.errors?.languages ? <p className="text-xs text-danger">{s.errors.languages[0]}</p> : null}
          </fieldset>
          <div className="space-y-5 border-t border-border pt-6">
            <Field label="Slogan" name="headline" errors={s?.errors?.headline} hint="Kurze Überschrift unter deinem Namen, max. 90 Zeichen.">
              <Input id="headline" name="headline" defaultValue={profile.headline ?? ""} maxLength={90} />
            </Field>
            <Field label="Beschreibung" name="description" errors={s?.errors?.description} required hint="80–5.000 Zeichen. Keine Angaben, die gegen § 32 ProstSchG verstoßen, keine Hinweise auf Minderjährigkeit.">
              <Textarea id="description" name="description" rows={12} defaultValue={profile.description} maxLength={5000} />
            </Field>
          </div>
        </div>
      )}
    </StepForm>
  );
}

type StepImage = { id: string; thumb: string; original: string; crop: Area | null; status: string; isCover: boolean; rejectReason: string | null };

/**
 * Schritt 5 „Bilder“: Anzeigebild und weitere Bilder – je ein Feld zum Hineinziehen mit Vorschau, darunter „Durchsuchen“.
 * Beim Speichern werden die Bilder einzeln nacheinander hochgeladen (Fortschrittsanzeige).
 */
export function ImagesStep({ profileId, images, onDelete, onCover, maxImages, nextHref }: {
  profileId: string;
  images: StepImage[];
  onDelete: (fd: FormData) => Promise<void>;
  onCover: (fd: FormData) => Promise<void>;
  maxImages: number;
  nextHref: string;
}) {
  const router = useRouter();
  const [coverFile, setCoverFile] = useState<File[]>([]);
  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pickErrors, setPickErrors] = useState<string[]>([]);
  const [, startTransition] = useTransition();
  // Zuschneiden: gewählter Ausschnitt je neuer Datei, Warteschlange neu gewählter Bilder, Bearbeitung vorhandener Bilder
  const [crops, setCrops] = useState<Map<File, { pct: Area; preview: string }>>(new Map());
  const [cropQueue, setCropQueue] = useState<{ file: File; kind: "cover" | "gallery"; isNew: boolean }[]>([]);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [recrop, setRecrop] = useState<StepImage | null>(null);
  const [recropBusy, setRecropBusy] = useState(false);
  const current = cropQueue[0] ?? null;
  useEffect(() => {
    if (!current) { setCropSrc(null); return; }
    const url = URL.createObjectURL(current.file);
    setCropSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [current]);

  /** Neu gewählte Dateien nacheinander zuschneiden lassen. */
  const pick = (kind: "cover" | "gallery", next: File[]) => {
    const before = kind === "cover" ? coverFile : galleryFiles;
    const added = next.filter((f) => !before.includes(f));
    (kind === "cover" ? setCoverFile : setGalleryFiles)(next);
    if (added.length) setCropQueue((q) => [...q, ...added.map((file) => ({ file, kind, isNew: true }))]);
  };
  const applyCrop = async ({ pct, px }: CropResult) => {
    if (!current || !cropSrc) return;
    const preview = await croppedPreview(cropSrc, px);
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
    if (current?.isNew) (current.kind === "cover" ? setCoverFile : setGalleryFiles)((list) => list.filter((f) => f !== current.file));
    setCropQueue((q) => q.slice(1));
  };
  const applyRecrop = async ({ pct }: CropResult) => {
    if (!recrop) return;
    setRecropBusy(true);
    const r = await recropImageAction(recrop.id, JSON.stringify(pct));
    setRecropBusy(false);
    setResult({ ok: !!r?.ok, message: r?.message ?? "Zuschneiden fehlgeschlagen." });
    if (r?.ok) { setRecrop(null); router.refresh(); }
  };
  const cover = images.find((i) => i.isCover) ?? null;
  const gallery = images.filter((i) => !i.isCover);
  const statusLabel: Record<string, string> = { PENDING: "In Prüfung", APPROVED: "Freigegeben", REJECTED: "Abgelehnt" };
  const free = maxImages - images.length;
  const pending = coverFile.length + galleryFiles.length;

  const act = (fn: (fd: FormData) => Promise<void>, imageId: string) => startTransition(async () => {
    const fd = new FormData();
    fd.set("imageId", imageId);
    await fn(fd);
    router.refresh();
  });

  async function save(goNext: boolean) {
    setResult(null);
    setPickErrors([]);
    if (!pending) { if (goNext) router.push(nextHref); else setResult({ ok: true, message: "Keine neuen Bilder ausgewählt." }); return; }
    if (!consent) { setResult({ ok: false, message: "Bitte bestätige die Bildrechte und die Einwilligung der abgebildeten Person." }); return; }
    if (pending > free) { setResult({ ok: false, message: `Es sind maximal ${maxImages} Bilder pro Sedcard erlaubt (noch ${Math.max(free, 0)} frei).` }); return; }
    const queue = [...coverFile.map((f) => ({ f, kind: "cover" })), ...galleryFiles.map((f) => ({ f, kind: "gallery" }))];
    const errors: string[] = [];
    const failed = { cover: [] as File[], gallery: [] as File[] };
    for (const [i, { f, kind }] of queue.entries()) {
      setBusy(`Lade Bild ${i + 1} von ${queue.length} hoch …`);
      const fd = new FormData();
      fd.set("profileId", profileId);
      fd.set("kind", kind);
      fd.set("imageConsent", "on");
      fd.set("image", f);
      const c = crops.get(f);
      if (c) fd.set("crop", JSON.stringify(c.pct));
      try {
        const r = await uploadProfileImageAction(fd);
        if (!r?.ok) { errors.push(r?.message ?? `${f.name}: Upload fehlgeschlagen.`); failed[kind as "cover" | "gallery"].push(f); }
      } catch {
        errors.push(`${f.name}: Upload fehlgeschlagen.`);
        failed[kind as "cover" | "gallery"].push(f);
      }
    }
    setBusy(null);
    setCoverFile(failed.cover);
    setGalleryFiles(failed.gallery);
    const done = queue.length - errors.length;
    router.refresh();
    if (errors.length) setResult({ ok: done > 0, message: `${done} von ${queue.length} Bild(ern) hochgeladen. ${errors.join(" ")}` });
    else if (goNext) router.push(nextHref);
    else setResult({ ok: true, message: `${done} Bild(er) hochgeladen. Neue Bilder werden vor der Veröffentlichung geprüft.` });
  }

  const tile = (img: StepImage) => (
    <div key={img.id} className="overflow-hidden rounded-lg border border-border bg-surface-2">
      <div className="relative aspect-[3/4]">
        <Image src={img.thumb} alt="" fill className="object-cover" unoptimized />
        <span className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wider ${img.status === "APPROVED" ? "bg-success/80 text-black" : img.status === "REJECTED" ? "bg-danger/90 text-white" : "bg-warning/90 text-black"}`}>{statusLabel[img.status]}</span>
      </div>
      {img.rejectReason ? <p className="px-2 pt-2 text-[11px] text-danger">{img.rejectReason.replace("[SPERRE] ", "")}</p> : null}
      <div className="flex items-center gap-1 p-1.5">
        <button type="button" onClick={() => act(onCover, img.id)} className="min-w-0 flex-1 truncate rounded px-2 py-1.5 text-left text-xs text-muted hover:bg-surface-3 hover:text-gold">Als Anzeigebild</button>
        <button type="button" onClick={() => setRecrop(img)} aria-label="Bild zuschneiden" title="Zuschneiden" className="shrink-0 rounded p-1.5 text-muted hover:bg-surface-3 hover:text-gold"><Crop className="size-4" /></button>
        <button type="button" onClick={() => act(onDelete, img.id)} aria-label="Bild löschen" title="Löschen" className="shrink-0 rounded p-1.5 text-danger hover:bg-danger/10"><Trash2 className="size-4" /></button>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <ImageCropDialog src={cropSrc} title={current?.kind === "cover" ? "Anzeigebild zuschneiden" : "Bild zuschneiden"}
        initial={current && !current.isNew ? crops.get(current.file)?.pct : null}
        cancelLabel={current?.isNew ? "Bild verwerfen" : "Abbrechen"} onApply={applyCrop} onCancel={cancelCrop} />
      <ImageCropDialog src={recrop?.original ?? null} title="Bild zuschneiden" initial={recrop?.crop} busy={recropBusy}
        onApply={applyRecrop} onCancel={() => setRecrop(null)} />
      {result ? <Alert variant={result.ok ? "success" : "error"}>{result.message}</Alert> : null}
      {pickErrors.length ? <Alert variant="error">{pickErrors.join(" ")}</Alert> : null}

      {/* Anzeigebild */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-xl text-white">Anzeigebild</h3>
          {cover ? (
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => setRecrop(cover)} className="inline-flex items-center gap-1 text-xs text-gold hover:underline"><Crop className="size-3.5" /> Zuschneiden</button>
              <button type="button" onClick={() => act(onDelete, cover.id)} className="text-xs text-danger hover:underline">Anzeigebild löschen</button>
            </div>
          ) : null}
        </div>
        <p className="text-xs text-subtle">Das Titelbild deiner Sedcard auf der Startseite, im Banner und in den Suchergebnissen. Es erscheint auch in deiner Galerie.</p>
        <DropZone label="Anzeigebild" files={coverFile} onChange={(f) => pick("cover", f)} onErrors={setPickErrors} disabled={!!busy}
          previewOf={(f) => crops.get(f)?.preview} onEdit={(file) => setCropQueue((q) => [...q, { file, kind: "cover", isNew: false }])}
          current={cover ? { src: cover.thumb, badge: statusLabel[cover.status] } : null}
          hint="JPEG, PNG oder WebP, max. 10 MB, mind. 300 × 300 Pixel" />
      </section>

      {/* Weitere Bilder */}
      <section className="space-y-3 border-t border-border pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-xl text-white">Bilder hochladen</h3>
          <span className="text-xs text-subtle">{images.length} von {maxImages} Bildern</span>
        </div>
        {gallery.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{gallery.map(tile)}</div> : null}
        <DropZone label="Bilder hochladen" multiple files={galleryFiles} onChange={(f) => pick("gallery", f)} onErrors={setPickErrors} disabled={!!busy}
          previewOf={(f) => crops.get(f)?.preview} onEdit={(file) => setCropQueue((q) => [...q, { file, kind: "gallery", isNew: false }])}
          hint="Mehrere Bilder gleichzeitig möglich – JPEG, PNG oder WebP, max. 10 MB je Bild" />
      </section>

      <div className="space-y-5 border-t border-border pt-6">
        <label className="flex items-start gap-3 rounded-lg border border-border bg-background-alt p-4 text-sm">
          <Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          <span>Ich bestätige, dass ich alle Rechte an den Bildern besitze, die abgebildete Person volljährig ist und der Veröffentlichung ausdrücklich und freiwillig zugestimmt hat.</span>
        </label>
        <p className="text-xs text-subtle">Metadaten (z. B. GPS-Standort) werden automatisch entfernt. Neue Bilder werden vor der Veröffentlichung geprüft.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={!!busy} onClick={() => save(false)}>Speichern</Button>
          <Button type="button" disabled={!!busy} onClick={() => save(true)}>Speichern & weiter</Button>
          {busy ? <span role="status" className="text-sm text-muted">{busy}</span> : pending ? <span className="text-xs text-subtle">{pending} neue(s) Bild(er) werden beim Speichern hochgeladen.</span> : null}
        </div>
      </div>
    </div>
  );
}

type FilterDef = { id: string; key: string; label: string; type: "SELECT" | "MULTISELECT" | "BOOLEAN" | "NUMBER"; unit: string | null; helpText: string | null; minValue: number | null; maxValue: number | null; perPerson: boolean; options: { id: string; label: string; value?: string }[] };
type AttrValue = { filterId: string; person: number; numberValue: number | null; boolValue: boolean | null; optionIds: string[] };


type ContactDataProfile = {
  id: string; contactPhone: string | null; phoneVerified: boolean; whatsappEnabled: boolean; whatsappPhone: string | null; telegramEnabled: boolean; telegramUsername: string | null;
  street: string | null; houseNumber: string | null; postalCode: string | null; city: string; district: string | null; showAddress: boolean; showPhone: boolean;
};

/** Schritt 2 „Kontaktdaten“: Telefonnummer (SMS-Bestätigung), Messenger, Adresse. */
export function ContactDataStep({ profile }: { profile: ContactDataProfile }) {
  const [phone, setPhone] = useState(profile.contactPhone ? formatPhone(profile.contactPhone) : "");
  const [verifiedPhone, setVerifiedPhone] = useState(profile.phoneVerified ? profile.contactPhone : null);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [sms, setSms] = useState<PhoneCodeState | null>(null);
  const [pending, startTransition] = useTransition();
  const [city, setCity] = useState(profile.city);
  const [district, setDistrict] = useState(profile.district ?? "");
  const [showAddress, setShowAddress] = useState(profile.showAddress);
  const [telegram, setTelegram] = useState(profile.telegramEnabled);
  const [whatsapp, setWhatsapp] = useState(profile.whatsappEnabled);
  const [showPhone, setShowPhone] = useState(profile.showPhone);
  const verified = !!verifiedPhone && normalizePhone(phone) === verifiedPhone;
  const districts = districtsForCity(city);

  const sendCode = () => startTransition(async () => {
    const r = await sendPhoneCodeAction(profile.id, phone);
    setSms(r);
    if (r.verified && r.phone) setVerifiedPhone(r.phone);
    else if (r.ok) { setCodeSent(true); setCode(""); }
  });
  const verifyCode = () => startTransition(async () => {
    const r = await verifyPhoneCodeAction(profile.id, code);
    setSms(r);
    if (r.verified && r.phone) { setVerifiedPhone(r.phone); setCodeSent(false); setPhone(formatPhone(r.phone)); }
  });

  return (
    <StepForm action={saveContactDataAction} profileId={profile.id}>
      {(s) => (
        <div className="space-y-8">
          {/* Adresse */}
          <div className="space-y-5">
            <h3 className="font-display text-xl text-white">Adresse</h3>
            <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-4 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-5">
              <Field label="Straße" name="street" errors={s?.errors?.street}>
                <Input id="street" name="street" autoComplete="address-line1" defaultValue={profile.street ?? ""} maxLength={80} />
              </Field>
              <Field label="Hausnr." name="houseNumber" errors={s?.errors?.houseNumber}>
                <Input id="houseNumber" name="houseNumber" defaultValue={profile.houseNumber ?? ""} maxLength={10} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5">
              <Field label="PLZ" name="postalCode" errors={s?.errors?.postalCode}>
                <Input id="postalCode" name="postalCode" autoComplete="postal-code" defaultValue={profile.postalCode ?? ""} inputMode="numeric" maxLength={5} />
              </Field>
              <Field label="Stadt" name="city" errors={s?.errors?.city} required>
                <Input id="city" name="city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} />
              </Field>
              <div className="col-span-2 sm:col-span-1">
                <Field label="Bezirk" name="district" errors={s?.errors?.district}>
                  {districts ? (
                    <FancySelect key={`d-${city.trim().toLowerCase()}`} name="district" ariaLabel="Bezirk" placeholder="Bezirk wählen" defaultValue={districts.includes(district) ? district : ""}
                      onChange={setDistrict} options={districts.map((d) => ({ value: d, label: d }))} />
                  ) : (
                    <Input id="district" name="district" value={district} onChange={(e) => setDistrict(e.target.value)} maxLength={80} />
                  )}
                </Field>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Switch id="showAddress" name="showAddress" checked={showAddress} onChange={setShowAddress} label="Adresse anzeigen" />
              <label htmlFor="showAddress" className="text-sm font-medium text-foreground">Adresse anzeigen: <span className={showAddress ? "text-gold" : "text-muted"}>{showAddress ? "Ja" : "Nein"}</span></label>
            </div>
            <p className="text-xs text-subtle">
              {showAddress ? "Straße, Hausnummer, PLZ, Stadt und Bezirk sind auf deiner Sedcard sichtbar." : "Öffentlich sind nur Bezirk und Stadt sichtbar – Straße und Hausnummer bleiben verborgen."}
            </p>
          </div>
          {/* Telefonnummer + Messenger nebeneinander */}
          <div className="grid gap-8 border-t border-border pt-6 md:grid-cols-2">
            {/* Telefonnummer */}
            <div className="min-w-0 space-y-3">
              <Field label="Telefonnummer" name="contactPhone" errors={s?.errors?.contactPhone} required hint="Wird per SMS-Code bestätigt. Pflicht für die Veröffentlichung.">
                <div className="flex flex-col gap-3 sm:flex-row md:flex-col xl:flex-row">
                  <Input id="contactPhone" name="contactPhone" type="tel" autoComplete="tel" placeholder="z. B. 0151 1234567" value={phone}
                    onChange={(e) => { setPhone(e.target.value); setCodeSent(false); setSms(null); }} className="min-w-0 sm:flex-1" />
                  {!verified ? (
                    <Button type="button" variant="outline" className="shrink-0" onClick={sendCode} disabled={pending || !phone.trim()}>{codeSent ? "Code erneut senden" : "Code per SMS senden"}</Button>
                  ) : null}
                </div>
              </Field>
              <p className={verified ? "flex items-center gap-1.5 text-sm text-success" : "flex items-center gap-1.5 text-sm text-warning"}>
                {verified ? <BadgeCheck className="size-4" /> : <CircleAlert className="size-4" />}
                {verified ? "Telefonnummer verifiziert" : "Telefonnummer noch nicht verifiziert"}
              </p>
              {codeSent && !verified ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="space-y-1.5">
                    <label htmlFor="smsCode" className="text-sm font-medium text-foreground">SMS-Code</label>
                    <Input id="smsCode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6-stelliger Code" value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); verifyCode(); } }} className="sm:w-48" />
                  </div>
                  <Button type="button" onClick={verifyCode} disabled={pending || code.length !== 6}>Bestätigen</Button>
                </div>
              ) : null}
              {sms ? <p role="status" className={sms.ok ? "text-sm text-muted" : "text-sm text-danger"}>{sms.message}</p> : null}
              {sms?.devCode ? <p className="rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning">Testmodus (noch kein SMS-Anbieter angebunden): Dein Code lautet <strong>{sms.devCode}</strong>.</p> : null}
              <div className="flex items-center gap-3 pt-1">
                <Switch id="showPhone" name="showPhone" checked={showPhone} onChange={setShowPhone} label="Telefonnummer anzeigen" />
                <label htmlFor="showPhone" className="text-sm font-medium text-foreground">Telefonnummer anzeigen: <span className={showPhone ? "text-gold" : "text-muted"}>{showPhone ? "Ja" : "Nein"}</span></label>
              </div>
              <p className="text-xs text-subtle">
                {showPhone
                  ? "Kunden sehen deine Nummer nach Klick auf „Kontaktdaten anzeigen“ und können dich anrufen."
                  : "Deine Nummer wird auf der Sedcard nicht angezeigt. Kontakt ist nur über WhatsApp oder Telegram möglich (dort sieht der Kunde deine Nummer bzw. deinen Benutzernamen erst im Chat)."}
              </p>
              {!showPhone && !whatsapp && !telegram ? (
                <p className="flex items-start gap-1.5 text-xs text-warning"><CircleAlert className="mt-0.5 size-3.5 shrink-0" /> Ohne angezeigte Nummer und ohne WhatsApp oder Telegram können Kunden dich nicht erreichen.</p>
              ) : null}
            </div>

            {/* Messenger */}
            <div className="min-w-0 space-y-3">
              <div className="space-y-1.5">
                <Label>Messenger</Label>
                <div className="flex h-10 flex-wrap items-center gap-x-8 gap-y-2 text-sm">
                  <label className="flex items-center gap-2"><Checkbox name="whatsappEnabled" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} /> WhatsApp</label>
                  <label className="flex items-center gap-2"><Checkbox name="telegramEnabled" checked={telegram} onChange={(e) => setTelegram(e.target.checked)} /> Telegram</label>
                </div>
                <p className="text-xs text-subtle">WhatsApp öffnet für Kunden direkt den Chat mit dir, vorausgefüllt mit „{WHATSAPP_GREETING}“</p>
              </div>
              {whatsapp ? (
                <Field label="Eigene WhatsApp-Nummer (optional)" name="whatsappPhone" errors={s?.errors?.whatsappPhone}
                  hint="Nur ausfüllen, wenn du für WhatsApp eine andere Nummer nutzt. Leer = WhatsApp über deine Telefonnummer.">
                  <Input id="whatsappPhone" name="whatsappPhone" type="tel" placeholder="z. B. 0160 1234567" defaultValue={profile.whatsappPhone ? formatPhone(profile.whatsappPhone) : ""} maxLength={30} autoComplete="off" />
                </Field>
              ) : null}
              {telegram ? (
                <Field label="Telegram-Benutzername (empfohlen)" name="telegramUsername" errors={s?.errors?.telegramUsername}
                  hint="Mit Benutzername öffnet der Telegram-Button immer deinen Chat – auch wenn deine Nummer in Telegram nicht auffindbar ist.">
                  <Input id="telegramUsername" name="telegramUsername" placeholder="@benutzername" defaultValue={profile.telegramUsername ? `@${profile.telegramUsername}` : ""} maxLength={60} autoComplete="off" />
                </Field>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </StepForm>
  );
}

/** Häkchen im Pillen-Stil (für kurze Auswahllisten). */
function CheckPill({ name, value, label, defaultChecked, checked, onChange, type = "checkbox" }: { name: string; value: string; label: string; defaultChecked?: boolean; checked?: boolean; onChange?: (v: boolean) => void; type?: "checkbox" | "radio" }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-full border border-border px-3.5 py-2 text-sm text-muted transition-colors hover:border-border-strong has-[:checked]:border-gold/70 has-[:checked]:bg-gold/10 has-[:checked]:text-foreground">
      <Checkbox type={type} name={name} value={value} defaultChecked={defaultChecked} checked={checked} onChange={onChange ? (e) => onChange(e.target.checked) : undefined} />
      {label}
    </label>
  );
}

/** Ein Service-Abschnitt als Karte: Überschrift, „Alle auswählen“ und alle Punkte als anklickbare Felder. */
function ServiceGroup({ name, label, options, initial }: { name: string; label: string; options: { id: string; label: string }[]; initial: string[] }) {
  const [selected, setSelected] = useState<string[]>(initial);
  const all = selected.length === options.length;
  const toggle = (id: string, on: boolean) => setSelected((cur) => (on ? [...cur, id] : cur.filter((x) => x !== id)));
  return (
    <section className="rounded-xl border border-border bg-surface-2 p-3 sm:p-5" aria-label={label}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h4 className="font-display text-lg text-white">{label}</h4>
        <button type="button" onClick={() => setSelected(all ? [] : options.map((o) => o.id))}
          className="shrink-0 rounded-full border border-border px-3 py-1 text-xs text-muted transition-colors hover:border-gold/60 hover:text-gold">
          {all ? "Alle abwählen" : "Alle auswählen"}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-4">
        {options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <label key={o.id} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-[13px] leading-snug transition-colors sm:gap-2.5 sm:px-3 sm:text-sm",
              on ? "border-gold/60 bg-gold/10 text-foreground" : "border-border bg-background-alt/60 text-muted hover:border-border-strong hover:text-foreground")}>
              <Checkbox name={name} value={o.id} checked={on} onChange={(e) => toggle(o.id, e.target.checked)} />
              <span className="min-w-0 hyphens-auto [overflow-wrap:anywhere]" lang="de">{o.label}</span>
            </label>
          );
        })}
      </div>
    </section>
  );
}

const SERVICE_TOP_KEYS = ["wen_treff_ich", MEETING_FILTER_KEY, OUTCALL_PLACE_KEY, "auch_mit"];

/** Schritt 3 „Service“: Wen treff ich?, Treffmöglichkeiten, Auch mit, dann jede Service-Gruppe als eigener Abschnitt mit Häkchen. */
export function ServiceStep({ profileId, filters, values }: { profileId: string; filters: FilterDef[]; values: AttrValue[] }) {
  const byKey = (k: string) => filters.find((f) => f.key === k);
  const sel = (f: FilterDef) => values.find((v) => v.filterId === f.id && v.person === 1)?.optionIds ?? [];
  const meeting = byKey(MEETING_FILTER_KEY);
  const outcallOpt = meeting?.options.find((o) => o.value === OUTCALL_VALUE);
  const [outcall, setOutcall] = useState(!!meeting && !!outcallOpt && sel(meeting).includes(outcallOpt.id));
  const place = byKey(OUTCALL_PLACE_KEY);
  const [placeId, setPlaceId] = useState(place ? sel(place)[0] ?? "" : "");
  const rest = filters.filter((f) => !SERVICE_TOP_KEYS.includes(f.key));
  const groups = rest.filter((f) => f.type === "MULTISELECT" || f.type === "SELECT");
  const flags = rest.filter((f) => f.type === "BOOLEAN");

  const pills = (f: FilterDef | undefined) =>
    f ? (
      <fieldset className="space-y-2.5">
        <legend className="mb-2.5 text-sm font-medium text-foreground/90">{f.label}</legend>
        <div className="flex flex-wrap gap-2">
          {f.options.map((o) => <CheckPill key={o.id} name={`attr_${f.key}`} value={o.id} label={o.label} defaultChecked={sel(f).includes(o.id)} />)}
        </div>
      </fieldset>
    ) : null;

  if (!filters.length) return <p className="text-sm text-muted">Für diese Kategorie sind keine Service-Angaben konfiguriert.</p>;

  return (
    <StepForm action={saveServiceAction} profileId={profileId}>
      {() => (
        <div className="space-y-8">
          <div className="space-y-6 rounded-xl border border-border bg-surface-2 p-4 sm:p-5">
            {pills(byKey("wen_treff_ich"))}
            {meeting ? (
              <fieldset>
                <legend className="mb-2.5 text-sm font-medium text-foreground/90">{meeting.label}</legend>
                <div className="flex flex-wrap items-center gap-2">
                  {meeting.options.map((o) =>
                    o.id === outcallOpt?.id ? (
                      <CheckPill key={o.id} name={`attr_${meeting.key}`} value={o.id} label={o.label} checked={outcall}
                        onChange={(v) => { setOutcall(v); if (!v) setPlaceId(""); }} />
                    ) : (
                      <CheckPill key={o.id} name={`attr_${meeting.key}`} value={o.id} label={o.label} defaultChecked={sel(meeting).includes(o.id)} />
                    ),
                  )}
                </div>
                {outcallOpt && place ? (
                  <div className={cn("mt-3 flex flex-wrap items-center gap-2 transition-opacity", outcall ? "" : "opacity-60")} role="radiogroup" aria-label="Outcall: Hotel, Privat oder Hotel/Privat">
                    <span className="mr-1 text-xs uppercase tracking-wider text-subtle">Outcall</span>
                    {place.options.map((o) => (
                      <CheckPill key={o.id} type="radio" name={`attr_${place.key}`} value={o.id} label={o.label} checked={placeId === o.id}
                        onChange={(v) => { if (v) { setPlaceId(o.id); setOutcall(true); } }} />
                    ))}
                  </div>
                ) : null}
              </fieldset>
            ) : null}
            {pills(byKey("auch_mit"))}
          </div>

          {/* Serviceleistungen: Abschnitt für Abschnitt als Karten, alle Punkte mit Häkchen */}
          {groups.length ? (
            <div className="space-y-4 border-t border-border pt-6">
              <h3 className="font-display text-2xl text-white">Serviceleistungen</h3>
              <div className="space-y-4">
                {groups.map((f) =>
                  f.type === "MULTISELECT" ? (
                    <ServiceGroup key={f.id} name={`attr_${f.key}`} label={f.label} options={f.options} initial={sel(f)} />
                  ) : (
                    <div key={f.id} className="rounded-xl border border-border bg-surface-2 p-4">
                      <p className="mb-3 font-display text-lg text-white">{f.label}</p>
                      <FancySelect name={`attr_${f.key}`} ariaLabel={f.label} defaultValue={sel(f)[0] ?? ""} options={f.options.map((o) => ({ value: o.id, label: o.label }))} />
                    </div>
                  ),
                )}
              </div>
            </div>
          ) : null}
          {flags.length ? (
            <div className="space-y-3">
              {flags.map((f) => (
                <label key={f.id} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface-2 px-4 py-3.5 text-sm transition-colors hover:border-border-strong has-[:checked]:border-gold/60 has-[:checked]:bg-gold/10">
                  <Checkbox name={`attr_${f.key}`} value="yes" defaultChecked={values.find((v) => v.filterId === f.id && v.person === 1)?.boolValue === true} /> {f.label}
                </label>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </StepForm>
  );
}

type Avail = Availability;
/** Schritt 4 „Verfügbarkeit & Preise“. */
export function TimesPricesStep({ profile, meeting }: { profile: { id: string; availability: Avail; prices: PriceRow[]; priceNote: string | null }; meeting: { incall: boolean; outcall: boolean; outcallPlace: string | null } }) {
  return (
    <StepForm action={saveTimesPricesAction} profileId={profile.id}>
      {() => (
        <>
          <AvailabilityEditor initial={profile.availability} />
          <PriceEditor initial={profile.prices} incall={meeting.incall} outcall={meeting.outcall} outcallPlace={meeting.outcallPlace} serviceHref="?schritt=3" />
          <Field label="Hinweis zu den Preisen" name="priceNote">
            <Input id="priceNote" name="priceNote" defaultValue={profile.priceNote ?? ""} maxLength={300} placeholder="z. B. Preise sind Richtwerte, Details nach Absprache" />
          </Field>
        </>
      )}
    </StepForm>
  );
}

export function ModelConsentUpload({ profileId }: { profileId: string }) {
  const [state, action] = useActionState(uploadModelConsentAction, undefined);
  return (
    <form action={action} className="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-4">
      <FormMessage state={state} />
      <input type="hidden" name="profileId" value={profileId} />
      <p className="text-sm text-warning">Für Profile, die über eine Agentur, einen Club oder ein Studio veröffentlicht werden, ist ein Altersnachweis und eine unterschriebene Einwilligung der dargestellten Person erforderlich.</p>
      <Input name="document" type="file" accept="image/jpeg,image/png,image/webp" className="h-auto py-2" aria-label="Nachweis hochladen" />
      <SubmitButton size="sm" variant="outline" pendingText="Wird hochgeladen …">Nachweis hochladen</SubmitButton>
    </form>
  );
}

export function SubmitStep({ profileId, ready, status, wasPublished = false }: { profileId: string; ready: boolean; status: string; wasPublished?: boolean }) {
  const [state, action] = useActionState(submitForReviewAction, undefined);
  const canSubmit = ["DRAFT", "REJECTED", "PAUSED", "EXPIRED"].includes(status);
  if (!canSubmit) {
    return <p className="text-sm text-muted">{status === "PENDING_REVIEW" ? "Deine Sedcard wird gerade geprüft." : status === "PUBLISHED" ? "Deine Sedcard ist veröffentlicht." : "Diese Sedcard kann derzeit nicht eingereicht werden."}</p>;
  }
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="profileId" value={profileId} />
      <div className="space-y-3 rounded-lg border border-border bg-background-alt p-4 text-sm">
        {[
          ["consentAdult", "Die dargestellte Person ist mindestens 18 Jahre alt."],
          ["consentVoluntary", "Die Anzeige wird freiwillig und ohne Druck oder Zwang Dritter veröffentlicht."],
          ["consentRights", "Für alle Bilder liegen die Rechte und die Einwilligung der abgebildeten Person vor."],
          ["consentLaw", "Die Anzeige entspricht den gesetzlichen Vorgaben (u. a. ProstSchG) und den Richtlinien von Top Girls. Eine erforderliche Anmeldebescheinigung liegt vor."],
        ].map(([n, l]) => (
          <label key={n} className="flex items-start gap-3"><Checkbox name={n} className="mt-0.5" /><span>{l}</span></label>
        ))}
      </div>
      <SubmitButton disabled={!ready} size="lg" pendingText="Wird eingereicht …">{(status === "PAUSED" || status === "EXPIRED") && wasPublished ? "Wieder aktivieren" : "Veröffentlichung beantragen"}</SubmitButton>
      {!ready ? <p className="text-xs text-subtle">Bitte vervollständige zuerst alle Punkte der Checkliste.</p> : null}
    </form>
  );
}

type SettingsProfile = { id: string; blockedCountries: string[]; blurForGuests: boolean; showOnlineStatus: boolean; notifyReview: boolean; notifyPromotion: boolean };

/** Eine Zeile mit Schiebeschalter, Titel und Erklärung. */
function SwitchRow({ name, title, text, initial }: { name: string; title: string; text: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  return (
    <div className="flex items-start justify-between gap-4 py-3.5">
      <div>
        <label htmlFor={`sw-${name}`} className="text-sm font-medium text-foreground">{title}</label>
        <p className="mt-0.5 text-xs text-subtle">{text}</p>
      </div>
      <Switch id={`sw-${name}`} name={name} checked={on} onChange={setOn} label={title} />
    </div>
  );
}

/** Schritt 8 „Einstellungen“: Länderfilter, Sichtbarkeit, Benachrichtigungen. */
export function SettingsStep({ profile, countries }: { profile: SettingsProfile; countries: { code: string; name: string; popular: boolean }[] }) {
  return (
    <StepForm action={saveSettingsAction} profileId={profile.id}>
      {() => (
        <div className="space-y-8">
          <section className="space-y-3">
            <h3 className="font-display text-xl text-white">Länderfilter</h3>
            <p className="text-sm text-muted">In welchen Ländern soll deine Sedcard nicht angezeigt werden? Mehrfachauswahl möglich.</p>
            <CountryPicker name="blockedCountries" options={countries} defaultValue={profile.blockedCountries} />
            <p className="text-xs text-subtle">Besucher aus diesen Ländern sehen deine Sedcard weder in Listen und Suche noch über den direkten Link. Das Land wird anhand der Internetverbindung ermittelt.</p>
          </section>

          <section className="border-t border-border pt-6">
            <h3 className="font-display text-xl text-white">Sichtbarkeit</h3>
            <div className="divide-y divide-border">
              <SwitchRow name="blurForGuests" title="Bilder verschwommen für Gäste anzeigen" text="Nicht angemeldete Besucher sehen deine Bilder unscharf, Mitglieder sehen sie normal." initial={profile.blurForGuests} />
              <SwitchRow name="showOnlineStatus" title="Online-Status anzeigen" text="Zeigt „Online“ auf deiner Sedcard, wenn du in den letzten 10 Minuten auf Top Girls aktiv warst." initial={profile.showOnlineStatus} />
            </div>
          </section>

          <section className="border-t border-border pt-6">
            <h3 className="font-display text-xl text-white">Benachrichtigung</h3>
            <p className="text-xs text-subtle">Hinweise erscheinen bei der Glocke oben im Menü.</p>
            <div className="divide-y divide-border">
              <SwitchRow name="notifyReview" title="Freigabestatus" text="Wenn deine Sedcard, Bilder oder die Echtheit geprüft wurden – freigegeben oder abgelehnt." initial={profile.notifyReview} />
              <SwitchRow name="notifyPromotion" title="Werbung & Push-Up Informationen" text="Wenn eine Platzierung oder ein Werbebanner ausläuft oder deine Sedcard von der ersten Seite rutscht." initial={profile.notifyPromotion} />
            </div>
          </section>
        </div>
      )}
    </StepForm>
  );
}
