import "server-only";
import { db } from "@/lib/db";
import { isStaff } from "@/lib/rbac";
import type { SessionUser } from "@/lib/auth/session";

/**
 * Stand der Forenregeln. Wer vorher zugestimmt hat, muss die geänderten Regeln einmal neu bestätigen.
 * Bei jeder inhaltlichen Änderung der Regeln (src/components/forum/rules.tsx) dieses Datum anheben.
 */
export const FORUM_RULES_VERSION = new Date("2026-12-28T00:00:00Z");

export function forumRulesAccepted(user: Pick<SessionUser, "forumRulesAcceptedAt">): boolean {
  return !!user.forumRulesAcceptedAt && user.forumRulesAcceptedAt >= FORUM_RULES_VERSION;
}

/**
 * Bereich „Warnungen“: nur Konten mit mindestens einer veröffentlichten Sedcard (und das Team).
 * So können Kunden – auch die, vor denen gewarnt wird – die Warnungen nicht lesen.
 */
export async function canSeeWarnings(user: Pick<SessionUser, "id" | "role">): Promise<boolean> {
  if (isStaff(user.role)) return true;
  return (await db.profile.count({ where: { ownerId: user.id, status: "PUBLISHED" } })) > 0;
}

/** Filter für Forenbereiche, die dieses Konto sehen darf. */
export async function visibleCategoryFilter(user: Pick<SessionUser, "id" | "role">) {
  return (await canSeeWarnings(user)) ? {} : { warnings: false };
}
