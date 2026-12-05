import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Sedcards mit offener Prüfung – alles läuft über die eine Gesamtprüfung (Admin → Prüfung):
 * eingereichte Sedcards, neue Bilder bei veröffentlichten Sedcards, eingegangene Echtheits-Videos
 * und offene Nachweise der dargestellten Person.
 */
export const needsReviewWhere: Prisma.ProfileWhereInput = {
  OR: [
    { status: "PENDING_REVIEW" },
    { status: "PUBLISHED", images: { some: { status: "PENDING" } } },
    { status: { in: ["PUBLISHED", "PENDING_REVIEW"] }, authenticityChecks: { some: { status: "SUBMITTED" } } },
    { status: { in: ["PUBLISHED", "PENDING_REVIEW"] }, verifications: { some: { status: "PENDING", docType: "MODEL_CONSENT" } } },
  ],
};
