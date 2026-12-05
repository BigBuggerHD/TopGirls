"use client";
import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { inputCls } from "./ui";

type Choice = "approve" | "reject" | "ban";
const CHOICES: { v: Choice; label: string; on: string }[] = [
  { v: "approve", label: "OK", on: "bg-success/20 text-success" },
  { v: "reject", label: "Ablehnen", on: "bg-warning/20 text-warning" },
  { v: "ban", label: "Sperren", on: "bg-danger/25 text-danger" },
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
      <div className="grid grid-cols-3 gap-0.5 p-1" role="radiogroup" aria-label="Entscheidung für dieses Bild">
        {CHOICES.map((c) => (
          <button key={c.v} type="button" role="radio" aria-checked={choice === c.v} onClick={() => setChoice(c.v)}
            className={cn("rounded px-1 py-1 text-[11px] transition-colors", choice === c.v ? c.on : "text-muted hover:bg-surface-3 hover:text-foreground")}>
            {c.label}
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
