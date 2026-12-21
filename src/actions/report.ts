"use server";

import { db } from "@/lib/db";
import { getClientIp, getCurrentUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { reportSchema, zodErrors, type ActionState } from "@/lib/validation";
import { REPORT_PRIORITY } from "@/lib/labels";

/**
 * Melde-/Abhilfeverfahren (Art. 16 DSA). Auch ohne Konto möglich.
 * Meldbar sind: Bild ohne Einwilligung, Fake-Profil, Spam/Werbung, Sonstiges.
 * Meldungen führen nie automatisch zur Sperrung – die Moderation entscheidet nach Prüfung.
 */
export async function submitReportAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const ip = (await getClientIp()) ?? "unknown";
  if (!rateLimit(`report:${ip}`, 10, 60 * 60_000).ok) return { ok: false, message: "Zu viele Meldungen. Bitte versuche es später erneut." };
  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return zodErrors(parsed.error);
  const user = await getCurrentUser();
  const d = parsed.data;

  await db.report.create({
    data: {
      reporterId: user?.id, reporterEmail: user ? null : d.reporterEmail ?? null,
      targetType: d.targetType, targetId: d.targetId, reason: d.reason, details: d.details, priority: REPORT_PRIORITY[d.reason],
    },
  });

  // Keine automatische Sperrung oder Deaktivierung: jede Meldung wird zuerst vom Team geprüft.
  return { ok: true, message: "Vielen Dank. Deine Meldung ist eingegangen und wird vorrangig geprüft." };
}
