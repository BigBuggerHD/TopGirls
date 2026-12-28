"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { checkContent } from "@/lib/content-filter";
import { rateLimit } from "@/lib/rate-limit";
import { canSeeWarnings, forumRulesAccepted } from "@/lib/forum";
import { maskPersonalData, type MaskKind } from "@/lib/forum-privacy";
import type { ActionState } from "@/lib/validation";

export async function acceptForumRulesAction() {
  const user = await requirePermission("forum.use");
  await db.user.update({ where: { id: user.id }, data: { forumRulesAcceptedAt: new Date() } });
  revalidatePath("/forum", "layout");
}

const body = z.string().trim().min(5, "Der Beitrag ist zu kurz.").max(8000, "Der Beitrag ist zu lang.");
const RULES_FIRST = "Bitte akzeptiere zuerst die (aktualisierten) Forenregeln auf der Forum-Startseite.";

/** Hinweis, was beim Speichern unkenntlich gemacht wurde. */
const maskedNote = (kinds: MaskKind[]) =>
  kinds.length ? ` Zum Datenschutz unkenntlich gemacht: ${kinds.join(", ")}.` : "";

/**
 * Inhaltsfilter nach dem Verdecken: Im Bereich „Warnungen“ sind Erfahrungsberichte über Kunden erlaubt (sofort sichtbar).
 * In allen anderen Bereichen werden mögliche Anschuldigungen zurückgehalten – sie gehören in „Warnungen“.
 */
function review(text: string, warnings: boolean) {
  if (warnings) return { flagged: false, reasons: [] as string[] };
  return checkContent(text);
}

export async function createThreadAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePermission("forum.use");
  if (!forumRulesAccepted(user)) return { ok: false, message: RULES_FIRST };
  if (!rateLimit(`thread:${user.id}`, 5, 60 * 60_000).ok) return { ok: false, message: "Du hast zu viele Themen erstellt. Bitte warte etwas." };
  const parsed = z.object({ categoryId: z.string().min(1), title: z.string().trim().min(5, "Titel: mindestens 5 Zeichen.").max(120), body }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const cat = await db.forumCategory.findFirst({ where: { id: parsed.data.categoryId, active: true } });
  if (!cat || (cat.warnings && !(await canSeeWarnings(user)))) return { ok: false, message: "Kategorie nicht gefunden." };
  // Datenschutz: Telefonnummern & Co. werden vor dem Speichern verdeckt – die vollständigen Daten werden nie gespeichert
  const title = maskPersonalData(parsed.data.title);
  const text = maskPersonalData(parsed.data.body);
  const kinds = maskPersonalData(`${parsed.data.title}\n${parsed.data.body}`).kinds;
  const check = review(`${title.text}\n${text.text}`, cat.warnings);
  const status = check.flagged ? "PENDING_REVIEW" : "VISIBLE";
  const thread = await db.forumThread.create({
    data: { categoryId: cat.id, authorId: user.id, title: title.text, status, posts: { create: { authorId: user.id, body: text.text, status, flagReason: check.flagged ? check.reasons.join(", ") : null } } },
  });
  if (check.flagged) {
    return { ok: true, message: `Dein Thema wurde zur Prüfung zurückgehalten (${check.reasons.join(", ")}). Warnungen vor bestimmten Kunden gehören in den Bereich „Warnungen“.${maskedNote(kinds)}` };
  }
  redirect(`/forum/thema/${thread.id}${kinds.length ? `?verdeckt=${encodeURIComponent(kinds.join(","))}` : ""}`);
}

export async function replyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePermission("forum.use");
  if (!forumRulesAccepted(user)) return { ok: false, message: RULES_FIRST };
  if (!rateLimit(`post:${user.id}`, 20, 10 * 60_000).ok) return { ok: false, message: "Du schreibst zu schnell. Bitte warte kurz." };
  const threadId = String(fd.get("threadId"));
  const parsed = body.safeParse(fd.get("body"));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };
  const thread = await db.forumThread.findFirst({ where: { id: threadId, status: "VISIBLE" }, include: { category: { select: { warnings: true } } } });
  if (!thread || (thread.category.warnings && !(await canSeeWarnings(user)))) return { ok: false, message: "Thema nicht gefunden." };
  if (thread.locked) return { ok: false, message: "Dieses Thema ist geschlossen." };
  const text = maskPersonalData(parsed.data);
  const check = review(text.text, thread.category.warnings);
  await db.forumPost.create({ data: { threadId, authorId: user.id, body: text.text, status: check.flagged ? "PENDING_REVIEW" : "VISIBLE", flagReason: check.flagged ? check.reasons.join(", ") : null } });
  if (!check.flagged) await db.forumThread.update({ where: { id: threadId }, data: { lastPostAt: new Date() } });
  revalidatePath(`/forum/thema/${threadId}`);
  return check.flagged
    ? { ok: true, message: `Dein Beitrag wurde zur Prüfung zurückgehalten (${check.reasons.join(", ")}).${maskedNote(text.kinds)}` }
    : { ok: true, message: `Beitrag veröffentlicht.${maskedNote(text.kinds)}` };
}
