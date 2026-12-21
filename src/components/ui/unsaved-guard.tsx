"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Dialog, DialogContent } from "./dialog";
import { Button } from "./button";

/** Formularinhalt als Vergleichswert (Dateien werden ignoriert). */
function snapshot(form: HTMLFormElement | null): string {
  if (!form) return "";
  return JSON.stringify([...new FormData(form).entries()].filter(([, v]) => typeof v === "string"));
}

/**
 * Warnung „Nicht gespeicherte Änderungen“ für ein Formular:
 *  - Klick auf einen Link (z. B. anderer Schritt, Menü) → eigener Dialog
 *  - Neu laden, Tab schließen, Adresse ändern → Rückfrage des Browsers
 * Geändert = aktueller Formularinhalt weicht vom zuletzt gespeicherten Stand ab.
 * Im Dialog: „Speichern & verlassen“ (`save` sendet das Formular ab; nach Erfolg geht es weiter),
 * „Ohne Speichern verlassen“ oder weiter bearbeiten.
 * `autoSave(url)`: Für solche Ziele (z. B. anderer Schritt des Assistenten) wird ohne Rückfrage
 * gespeichert und nach Erfolg weitergegangen; bei Fehlern bleibt man stehen und sieht die Meldungen.
 */
export function useUnsavedGuard(form: React.RefObject<HTMLFormElement | null>, opts: { result: { ok?: boolean } | undefined | null; save: () => void; autoSave?: (url: URL) => boolean }) {
  const router = useRouter();
  const saved = React.useRef<string | null>(null);
  const [leaveTo, setLeaveTo] = React.useState<string | null>(null);
  const [saveThenLeave, setSaveThenLeave] = React.useState<string | null>(null);
  const saveRef = React.useRef(opts.save);
  const autoSaveRef = React.useRef(opts.autoSave);
  React.useEffect(() => { saveRef.current = opts.save; autoSaveRef.current = opts.autoSave; });

  // Ausgangsstand kurz nach dem Laden merken (Auswahlfelder setzen ihre Werte erst nach dem ersten Rendern)
  React.useEffect(() => {
    const t = setTimeout(() => { saved.current = snapshot(form.current); }, 300);
    return () => clearTimeout(t);
  }, [form]);

  const isDirty = React.useCallback(() => saved.current !== null && snapshot(form.current) !== saved.current, [form]);

  // Nach erfolgreichem Speichern gilt der aktuelle Stand als gespeichert; ggf. zum gewünschten Ziel weiter
  React.useEffect(() => {
    if (!opts.result) return;
    if (!opts.result.ok) { setSaveThenLeave(null); return; }
    saved.current = snapshot(form.current);
    if (saveThenLeave) { const to = saveThenLeave; setSaveThenLeave(null); router.push(to); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.result]);

  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.pathname === location.pathname && url.search === location.search) return; // nur Sprungmarke
      if (!isDirty()) return;
      e.preventDefault();
      e.stopPropagation(); // verhindert auch die Navigation von Next.js-Links
      const to = url.origin === location.origin ? url.pathname + url.search + url.hash : url.href;
      if (autoSaveRef.current?.(url)) { setSaveThenLeave(to); saveRef.current(); return; }
      setLeaveTo(to);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty()) return;
      e.preventDefault();
      e.returnValue = "";
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => { document.removeEventListener("click", onClick, true); window.removeEventListener("beforeunload", onBeforeUnload); };
  }, [isDirty]);

  const go = (to: string) => (to.startsWith("/") ? router.push(to) : (location.href = to));

  const dialog = (
    <Dialog open={!!leaveTo} onOpenChange={(o) => !o && setLeaveTo(null)}>
      <DialogContent title="Nicht gespeicherte Änderungen" description="Du hast in diesem Schritt etwas geändert, aber noch nicht gespeichert. Wenn du die Seite jetzt verlässt, gehen die Änderungen verloren.">
        <div className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-foreground/90">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
          <span>Speichere jetzt, um deine Eingaben zu behalten.</span>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => { const to = leaveTo; setLeaveTo(null); saved.current = null; if (to) go(to); }}>
            Ohne Speichern verlassen
          </Button>
          <Button type="button" onClick={() => { setSaveThenLeave(leaveTo); setLeaveTo(null); opts.save(); }}>
            Speichern & verlassen
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
  return { dialog, isDirty };
}
