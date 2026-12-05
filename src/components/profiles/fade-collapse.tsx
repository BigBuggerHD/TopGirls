"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const BUTTON_SPACE = 48; // Platz für „Mehr anzeigen“
const MOBILE_HEIGHT = 420; // ohne Galerie daneben (Handy/Tablet)
const MIN_HEIGHT = 120; // mindestens ca. drei Zeilen

/**
 * Kürzt langen Inhalt so, dass er (samt Button) mit der Unterkante eines anderen Elements abschließt
 * – z. B. die Duo-Eigenschaften mit der Bildergalerie daneben. Der Inhalt läuft nach unten blass aus;
 * „Mehr anzeigen“ klappt ihn vollständig auf. Ist der Inhalt kurz genug, bleibt alles unverändert.
 */
export function FadeCollapse({ alignToId, children, className }: { alignToId: string; children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState<number | null>(MOBILE_HEIGHT);
  const [open, setOpen] = useState(false);

  useIsoLayoutEffect(() => {
    const measure = () => {
      const el = box.current;
      const content = inner.current;
      if (!el || !content) return;
      const anchor = document.getElementById(alignToId);
      const sideBySide = window.matchMedia("(min-width: 1024px)").matches && !!anchor;
      let max = MOBILE_HEIGHT;
      if (sideBySide && anchor) {
        const anchorBottom = anchor.getBoundingClientRect().bottom + window.scrollY;
        const top = el.getBoundingClientRect().top + window.scrollY;
        max = Math.max(MIN_HEIGHT, Math.round(anchorBottom - top - BUTTON_SPACE));
      }
      // Nur kürzen, wenn es sich lohnt (mehr als ca. zwei Zeilen zusätzlich)
      setLimit(content.scrollHeight > max + 80 ? max : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    const anchor = document.getElementById(alignToId);
    if (anchor) ro.observe(anchor);
    if (inner.current) ro.observe(inner.current);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [alignToId]);

  const collapsed = limit != null && !open;
  return (
    <div className={className}>
      <div ref={box} className="relative overflow-hidden transition-[max-height] duration-500 ease-out" style={{ maxHeight: collapsed ? limit : undefined }}>
        <div ref={inner}>{children}</div>
        {collapsed ? <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent via-background/60 to-background" /> : null}
      </div>
      {limit != null ? (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="group inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-1.5 text-xs uppercase tracking-wider text-muted transition-colors hover:border-gold/60 hover:text-gold"
          >
            {open ? "Weniger anzeigen" : "Mehr anzeigen"}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
