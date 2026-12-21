import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { PROFILE_STATUS, REPORT_REASON } from "@/lib/labels";
import { ROLE_LABELS } from "@/lib/rbac";
import { checkProfileText } from "@/lib/content-filter";
import { reviewAllAction } from "@/actions/admin";
import { requiresModelConsent } from "@/lib/model-consent";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/input";
import { AdminFlash, HiddenBack } from "@/components/admin/ui";
import { ReviewImageTile } from "@/components/admin/review-image-tile";
import { AuthenticityReview } from "@/components/admin/authenticity-review";
import { mediaUrl } from "@/lib/media";

export default async function AdminProfileDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; fehler?: string }> }) {
  await requirePermission("moderation.profiles", "/admin");
  const { id } = await params;
  const sp = await searchParams;
  const p = await db.profile.findUnique({
    where: { id },
    include: {
      owner: true, category: true, images: { orderBy: { sortOrder: "asc" } },
      attributes: { include: { filter: true, options: { include: { option: true } } } },
      verifications: { where: { docType: "MODEL_CONSENT" }, orderBy: { createdAt: "desc" } },
      authenticityChecks: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!p) notFound();
  const reports = await db.report.findMany({ where: { targetType: "PROFILE", targetId: id }, orderBy: { createdAt: "desc" } });
  const text = checkProfileText(`${p.stageName} ${p.headline ?? ""} ${p.description}`);
  const ownerProfiles = await db.profile.count({ where: { ownerId: p.ownerId } });
  const self = `/admin/sedcards/${id}`;
  const auth = p.authenticityChecks[0] ?? null;
  const needsConsent = await requiresModelConsent(p);
  const consentDoc = p.verifications[0] ?? null;

  return (
    <div>
      <Link href="/admin/sedcards" className="text-xs text-subtle hover:text-gold">← Prüfung & Sedcards</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-4xl text-white">{p.stageName}{p.age ? `, ${p.age}` : ""}{p.profileType === "DUO" ? ` & ${p.partnerName ?? "Person 2"}${p.age2 ? `, ${p.age2}` : ""} (Duo)` : ""}</h1>
        <Badge variant={p.status === "PUBLISHED" ? "success" : p.status === "PENDING_REVIEW" ? "warning" : "default"}>{PROFILE_STATUS[p.status]}</Badge>
      </div>
      <AdminFlash sp={sp} />
      {text.flagged ? <Alert variant="error" className="mb-4">Automatischer Inhaltsfilter: {text.reasons.join(", ")}</Alert> : null}
      {reports.length ? <Alert variant="warning" className="mb-4">{reports.length} Meldung(en): {reports.map((r) => REPORT_REASON[r.reason]).join(", ")}</Alert> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-3 font-display text-xl text-white">Inhalt</h2>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-subtle">Kategorie</dt><dd>{p.category.name}</dd></div>
              <div><dt className="text-subtle">Adresse</dt><dd>{[[p.street, p.houseNumber].filter(Boolean).join(" "), [p.postalCode, p.city].filter(Boolean).join(" "), p.district].filter(Boolean).join(", ") || "–"} <span className="text-xs text-subtle">({p.showAddress ? "öffentlich" : "nur Bezirk + Stadt öffentlich"})</span></dd></div>
              <div><dt className="text-subtle">Slogan</dt><dd>{p.headline ?? "–"}</dd></div>
              <div><dt className="text-subtle">Sprachen</dt><dd>{p.languages.join(", ") || "–"}</dd></div>
              <div><dt className="text-subtle">Telefon</dt><dd>{p.contactPhone ?? "–"} {p.contactPhone ? <span className={p.phoneVerifiedAt ? "text-xs text-success" : "text-xs text-warning"}>({p.phoneVerifiedAt ? "SMS-verifiziert" : "nicht verifiziert"})</span> : null}{p.contactPhone && !p.showPhone ? " · Nummer öffentlich ausgeblendet" : ""}{p.whatsappEnabled ? ` · WhatsApp${p.whatsappPhone ? ` (${p.whatsappPhone})` : ""}` : ""}{p.telegramEnabled ? ` · Telegram${p.telegramUsername ? ` (@${p.telegramUsername})` : ""}` : ""}</dd></div>
              <div><dt className="text-subtle">Einwilligungen bestätigt</dt><dd>{formatDateTime(p.consentConfirmedAt)}</dd></div>
            </dl>
            <p className="mt-4 whitespace-pre-line rounded-lg bg-background-alt p-4 text-sm text-foreground/85">{p.description || "–"}</p>
            {p.attributes.length ? <p className="mt-3 text-xs text-muted">{p.attributes.map((a) => `${a.filter.label}${a.person === 2 ? " (Person 2)" : ""}: ${a.numberValue ?? (a.boolValue == null ? a.options.map((o) => o.option.label).join("/") : a.boolValue ? "Ja" : "Nein")}`).join(" · ")}</p> : null}
          </section>
          {/* Gesamtprüfung: alles in einem Vorgang */}
          <form action={reviewAllAction} className="space-y-6 rounded-xl border border-gold/40 bg-surface p-5">
            <HiddenBack path="/admin/sedcards" />
            <input type="hidden" name="profileId" value={p.id} />
            <div>
              <h2 className="font-display text-2xl text-white">Prüfung</h2>
              <p className="text-xs text-subtle">Alles in einem Vorgang: Bilder, Echtheit &amp; Volljährigkeit{needsConsent ? ", Nachweis" : ""} und Entscheidung. Die Inhaberin erhält eine zusammengefasste Benachrichtigung.</p>
            </div>

            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white"><span className="flex size-6 items-center justify-center rounded-full bg-gold/15 text-xs text-gold">1</span> Bilder ({p.images.length})</h3>
              {p.images.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {p.images.map((img) => (
                    <ReviewImageTile key={img.id} img={{ id: img.id, thumb: mediaUrl(img.thumbKey)!, full: mediaUrl(img.storageKey)!, status: img.status, isCover: img.isCover, rejectReason: img.rejectReason, width: img.width, height: img.height }} />
                  ))}
                </div>
              ) : <p className="text-sm text-warning">Keine Bilder hochgeladen.</p>}
              <p className="text-xs text-subtle">Neue Bilder sind auf „OK“ vorbelegt. Ein Klick aufs Bild öffnet es groß.</p>
            </section>

            <section className="space-y-2 border-t border-border pt-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white"><span className="flex size-6 items-center justify-center rounded-full bg-gold/15 text-xs text-gold">2</span> Echtheit &amp; Volljährigkeit</h3>
              {p.authenticityVerifiedAt ? (
                <p className="text-sm text-success">Bereits bestätigt am {formatDateTime(p.authenticityVerifiedAt)}.</p>
              ) : (
                <>
                  <label className="flex items-start gap-3 rounded-lg border border-border bg-background-alt p-3 text-sm">
                    <input type="checkbox" name="authenticity" className="mt-0.5 size-4 accent-[#F3C2C6]" />
                    <span>Ich habe die Echtheit geprüft (Bilder{auth?.videoKey ? " und Echtheits-Video" : ""}) – die dargestellte Person ist volljährig.</span>
                  </label>
                  <p className="text-xs text-subtle">{auth?.videoKey ? "Das Echtheits-Video steht rechts; dort kannst du auch ein Standbild als Echtheitsfoto übernehmen." : auth ? "Echtheits-Link erstellt, aber noch kein Video eingegangen." : "Kein Echtheits-Video angefordert – Prüfung anhand der Bilder."}</p>
                </>
              )}
            </section>

            {needsConsent ? (
              <section className="space-y-2 border-t border-border pt-5">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-white"><span className="flex size-6 items-center justify-center rounded-full bg-gold/15 text-xs text-gold">3</span> Nachweis der dargestellten Person</h3>
                {!consentDoc ? (
                  <p className="text-sm text-warning">Noch kein Nachweis hochgeladen – Freigabe nicht möglich.</p>
                ) : consentDoc.status === "APPROVED" ? (
                  <p className="text-sm text-success">Bereits bestätigt.</p>
                ) : consentDoc.status === "PENDING" ? (
                  <>
                    {consentDoc.documentKey ? <a href={mediaUrl(consentDoc.documentKey)!} target="_blank" rel="noreferrer" className="text-sm text-gold underline">Nachweis öffnen</a> : null}
                    <label className="flex items-start gap-3 rounded-lg border border-border bg-background-alt p-3 text-sm">
                      <input type="checkbox" name="consent" className="mt-0.5 size-4 accent-[#F3C2C6]" />
                      <span>Einwilligung und Altersnachweis geprüft und in Ordnung. Das Dokument wird danach gelöscht.</span>
                    </label>
                  </>
                ) : (
                  <p className="text-sm text-danger">Abgelehnt – es muss ein neuer Nachweis hochgeladen werden.</p>
                )}
              </section>
            ) : null}

            <section className="space-y-3 border-t border-border pt-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white"><span className="flex size-6 items-center justify-center rounded-full bg-gold/15 text-xs text-gold">{needsConsent ? 4 : 3}</span> Entscheidung</h3>
              <Textarea name="reason" rows={2} placeholder="Begründung (Pflicht bei Zurückgeben/Sperren, wird der Inhaberin mitgeteilt)" />
              <div className="flex flex-wrap gap-2">
                <Button name="decision" value="approve">{p.status === "PUBLISHED" ? "Prüfung abschließen (bleibt online)" : "Alles freigeben & veröffentlichen"}</Button>
                <Button name="decision" value="reject" variant="secondary">Zur Überarbeitung zurückgeben</Button>
                <Button name="decision" value="block" variant="destructive">Sperren</Button>
              </div>
              <p className="text-xs text-subtle">Abgelehnte Bilder werden auch beim Zurückgeben gespeichert. Ist das Anzeigebild abgelehnt, wird das erste freigegebene Bild zum Anzeigebild.</p>
            </section>
          </form>
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border border-border bg-surface p-5 text-sm">
            <h2 className="mb-3 font-display text-xl text-white">Inhaber</h2>
            <p><Link href={`/admin/benutzer/${p.ownerId}`} className="text-gold hover:underline">{p.owner.email}</Link></p>
            <p className="text-muted">{ROLE_LABELS[p.owner.role]}{p.owner.companyName ? ` · ${p.owner.companyName}` : ""}</p>
            <p>E-Mail bestätigt: {p.owner.emailVerifiedAt ? formatDate(p.owner.emailVerifiedAt) : "nein"}</p>
            <p>Sedcards des Kontos: {ownerProfiles}</p>
          </section>

          <AuthenticityReview
            profileId={p.id}
            sedcardCity={p.city}
            verifiedAt={p.authenticityVerifiedAt ? formatDateTime(p.authenticityVerifiedAt) : null}
            photoUrl={p.authenticityPhotoKey ? mediaUrl(p.authenticityPhotoKey) : null}
            check={auth ? {
              id: auth.id, status: auth.status, createdAt: formatDateTime(auth.createdAt), videoUrl: auth.videoKey ? mediaUrl(auth.videoKey) : null,
              recordedAt: auth.recordedAt ? formatDateTime(auth.recordedAt) : null, locationShared: auth.locationShared,
              locationCity: auth.locationCity, locationKm: auth.locationKm, reviewNote: auth.reviewNote,
            } : null}
          />

          {p.status === "PUBLISHED" ? <Button asChild variant="outline" className="w-full"><Link href={`/profil/${p.slug}`}>Öffentliche Ansicht</Link></Button> : null}
        </aside>
      </div>
    </div>
  );
}
