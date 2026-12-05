import Link from "next/link";
import type { ProfileStatus } from "@prisma/client";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { PROFILE_STATUS } from "@/lib/labels";
import { needsReviewWhere } from "@/lib/queries/review";
import { ROLE_LABELS } from "@/lib/rbac";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { AdminFlash } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

export default async function AdminProfiles({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; ok?: string; fehler?: string }> }) {
  await requirePermission("moderation.profiles", "/admin");
  const sp = await searchParams;
  // Standard: „Zu prüfen“ = alles, was in der Gesamtprüfung offen ist
  const filter = sp.status === "alle" ? "alle" : Object.keys(PROFILE_STATUS).includes(sp.status ?? "") ? (sp.status as ProfileStatus) : "offen";
  const q = (sp.q ?? "").slice(0, 80);
  const profiles = await db.profile.findMany({
    where: {
      AND: [
        filter === "offen" ? needsReviewWhere : filter === "alle" ? {} : { status: filter },
        q ? { OR: [{ stageName: { contains: q, mode: "insensitive" } }, { city: { contains: q, mode: "insensitive" } }, { owner: { email: { contains: q, mode: "insensitive" } } }] } : {},
      ],
    },
    include: {
      owner: { select: { email: true, role: true } }, category: true,
      _count: { select: { images: true } },
      images: { where: { status: "PENDING" }, select: { id: true } },
      authenticityChecks: { where: { status: "SUBMITTED" }, select: { id: true } },
      verifications: { where: { status: "PENDING", docType: "MODEL_CONSENT" }, select: { id: true } },
    },
    orderBy: [{ submittedAt: "asc" }, { updatedAt: "desc" }],
    take: 200,
  });
  const open = (p: (typeof profiles)[number]) => [
    p.status === "PENDING_REVIEW" ? "Sedcard" : null,
    p.images.length ? `${p.images.length} neue${p.images.length === 1 ? "s Bild" : " Bilder"}` : null,
    p.authenticityChecks.length ? "Echtheits-Video" : null,
    p.verifications.length ? "Nachweis" : null,
  ].filter((x): x is string => !!x);
  return (
    <div>
      <PageHeader title="Prüfung & Sedcards" description="Alles Offene wird in einem Durchgang geprüft: Sedcard, Bilder, Echtheit & Volljährigkeit und Nachweise." />
      <AdminFlash sp={sp} />
      <div className="mb-4 flex flex-wrap gap-1">
        {[["offen", "Zu prüfen"], ["PUBLISHED", "Veröffentlicht"], ["REJECTED", "Zurückgegeben"], ["BLOCKED", "Gesperrt"], ["DRAFT", "Entwürfe"], ["alle", "Alle"]].map(([v, l]) => (
          <Link key={v} href={`?status=${v}`} className={cn("rounded-full px-3 py-1.5 text-xs", filter === v ? "bg-gold/15 text-gold" : "text-muted hover:text-foreground")}>{l}</Link>
        ))}
      </div>
      <form className="mb-4 max-w-sm"><input type="hidden" name="status" value={filter} /><Input name="q" defaultValue={q} placeholder="Name, Stadt oder E-Mail" aria-label="Suche" /></form>
      <Table>
        <THead><tr><TH>Sedcard</TH><TH>Inhaber</TH><TH>Status</TH><TH>Offen</TH><TH>Eingereicht</TH><TH /></tr></THead>
        <TBody>
          {profiles.map((p) => (
            <TR key={p.id}>
              <TD className="font-medium text-white">{p.stageName}<p className="text-xs font-normal text-subtle">{p.city} · {p._count.images} Bilder</p></TD>
              <TD className="text-xs">{p.owner.email}<p className="text-subtle">{ROLE_LABELS[p.owner.role]} · {p.category.name}</p></TD>
              <TD><Badge variant={p.status === "PUBLISHED" ? "success" : p.status === "PENDING_REVIEW" ? "warning" : p.status === "BLOCKED" || p.status === "REJECTED" ? "danger" : "default"}>{PROFILE_STATUS[p.status]}</Badge></TD>
              <TD><div className="flex flex-wrap gap-1">{open(p).length ? open(p).map((o) => <Badge key={o} variant="warning">{o}</Badge>) : <span className="text-xs text-subtle">–</span>}</div></TD>
              <TD className="text-xs">{formatDateTime(p.submittedAt)}</TD>
              <TD><Link href={`/admin/sedcards/${p.id}`} className="text-sm text-gold hover:underline">{open(p).length ? "Prüfen" : "Öffnen"}</Link></TD>
            </TR>
          ))}
          {profiles.length === 0 ? <TR><TD colSpan={6} className="py-8 text-center text-muted">Keine Einträge.</TD></TR> : null}
        </TBody>
      </Table>
    </div>
  );
}
