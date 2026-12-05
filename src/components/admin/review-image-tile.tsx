"use client";
import { useState } from "react";
import Image from "next/image";
import { Ban, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputCls } from "./ui";

type Choice = "approve" | "reject" | "ban";
const CHOICES: { v: Choice; label: string; Icon: typeof Check; on: string }[] = [
  { v: "approve", label: "OK – freigeben", Icon: Check, on: "bg-success/20 text-success ring-1 ring-success/40" },
  { v: "reject", label: "Ablehnen", Icon: X, on: "bg-warning/20 text-warning ring-1 ring-warning/40" },
  { v: "ban", label: "Sperren (Bild darf nirgends erneut hochgeladen werden)", Icon: Ban, on: "bg-danger/25 text-danger ring-1 ring-danger/50" },
];

/** Bild in der Gesamtprüfung: Vorschau, Auswahl OK / Ablehnen / Sperren (Hash-Sperre), Begründung bei Ablehnung. */
export function ReviewImageTile({ img }: { img: { id: string; thumb: string; full: string; status: string; isCover: boolean; rejectReason: string | null; width: number; height: number } }) {
  const [choice, setChoice] = useState<Choice>(img.status === "REJECTED" ? (img.rejectReason?.startsWith("[SPERRE]") ? "ban" : "reject") : "approve");
  return (
    <div className={cn("overflow-hidden rounded-lg border bg-surface-2 transition-colors", choice === "approve" ? "border-border" : choice === "reject" ? "border-warning/50" : "border-danger/60")}>
      <a href={img.full} target="_blank" rel="noreferrer" className="relative block aspect-[3/4]" title="In voller Größe öffnen">
        <Image src={img.thumb} alt="Zu prüfendes Bild" fill className={cn("object-cover", choice !== "approve" && "opacity-50")} unoptimized />
        <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] text-white">{img.width}×{img.height}</span>
        {img.isCover ? <span className="absolute right-1.5 top-1.5 rounded-full bg-gold px-2 py-0.5 text-[9px] font-semibold uppercase text-background">Anzeigebild</span> : null}
        {img.status === "PENDING" ? <span className="absolute bottom-1.5 left-1.5 rounded bg-warning/90 px-1.5 py-0.5 text-[9px] uppercase text-black">neu</span> : null}
      </a>
      <input type="hidden" name={`img_${img.id}`} value={choice} />
      <div className="grid grid-cols-3 gap-1 p-1.5" role="radiogroup" aria-label="Entscheidung für dieses Bild">
        {CHOICES.map((c) => (
          <button key={c.v} type="button" role="radio" aria-checked={choice === c.v} aria-label={c.label} title={c.label} onClick={() => setChoice(c.v)}
            className={cn("flex h-8 items-center justify-center rounded-md transition-colors", choice === c.v ? c.on : "text-subtle hover:bg-surface-3 hover:text-foreground")}>
            <c.Icon className="size-4" strokeWidth={2.5} />
          </button>
        ))}
      </div>
      {choice !== "approve" ? (
        <div className="px-1 pb-1">
          <input name={`imgreason_${img.id}`} defaultValue={img.rejectReason?.replace("[SPERRE] ", "") ?? ""} placeholder="Grund" className={`${inputCls} h-8 w-full text-xs`} />
        </div>
      ) : null}
    </div>
  );
}
