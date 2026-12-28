import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, Pin, Search, ShieldAlert } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { canSeeWarnings, forumRulesAccepted } from "@/lib/forum";
import { maskedPhoneNeedle, maskPersonalData } from "@/lib/forum-privacy";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { NewThreadForm } from "@/components/forum/forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default async function ForumCategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ nummer?: string }> }) {
  const user = await requirePermission("forum.use", "/forum");
  const { slug } = await params;
  const cat = await db.forumCategory.findFirst({ where: { slug, active: true } });
  if (!cat || (cat.warnings && !(await canSeeWarnings(user)))) notFound();

  // Warnungen: Suche nach den letzten 4 Ziffern einer Telefonnummer (nur diese werden gespeichert)
  const raw = cat.warnings ? (await searchParams).nummer?.replace(/\D/g, "") ?? "" : "";
  const last4 = raw.length >= 4 ? raw.slice(-4) : "";
  const needle = last4 ? maskedPhoneNeedle(last4) : null;

  const threads = await db.forumThread.findMany({
    where: {
      categoryId: cat.id, status: "VISIBLE",
      ...(needle ? { OR: [{ title: { contains: needle } }, { posts: { some: { status: "VISIBLE", body: { contains: needle } } } }] } : {}),
    },
    orderBy: [{ pinned: "desc" }, { lastPostAt: "desc" }], take: 100,
    include: { author: { select: { displayName: true, companyName: true } }, _count: { select: { posts: { where: { status: "VISIBLE" } } } } },
  });
  return (
    <div>
      <Link href="/forum" className="text-xs text-subtle hover:text-gold">← Forum</Link>
      <PageHeader title={cat.name} description={cat.description ?? undefined} />

      {cat.warnings ? (
        <form className="mb-6 flex flex-col gap-3 rounded-xl border border-gold/30 bg-gold/5 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="nummer" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium"><ShieldAlert className="size-4 text-gold" /> Nummer prüfen</label>
            <p className="mb-2 text-xs text-subtle">Gib die letzten 4 Ziffern einer Telefonnummer ein. Es werden nur Warnungen gefunden, in denen eine Nummer mit diesen Endziffern genannt wurde.</p>
            <Input id="nummer" name="nummer" inputMode="numeric" maxLength={20} placeholder="z. B. 5678" defaultValue={last4} className="sm:max-w-xs" />
          </div>
          <div className="flex gap-2">
            <Button type="submit"><Search /> Suchen</Button>
            {last4 ? <Button asChild variant="ghost"><Link href={`/forum/${cat.slug}`}>Zurücksetzen</Link></Button> : null}
          </div>
        </form>
      ) : null}

      {last4 ? <p className="mb-3 text-sm text-muted">{threads.length ? `${threads.length} ${threads.length === 1 ? "Warnung" : "Warnungen"} mit einer Nummer auf …${last4}` : `Keine Warnungen mit einer Nummer auf …${last4}.`}</p> : null}

      {threads.length === 0 ? (last4 ? null : <EmptyState title="Noch keine Themen" />) : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
          {threads.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <Link href={`/forum/thema/${t.id}`} className="flex items-center gap-2 font-medium text-white hover:text-gold">{t.pinned ? <Pin className="size-3.5 text-gold" /> : null}{t.locked ? <Lock className="size-3.5 text-subtle" /> : null}{maskPersonalData(t.title).text}</Link>
                <p className="text-xs text-subtle">von {t.author.companyName ?? t.author.displayName} · {formatDateTime(t.createdAt)}</p>
              </div>
              <div className="text-right text-xs text-subtle"><p>{t._count.posts} Beiträge</p><p>{formatDateTime(t.lastPostAt)}</p></div>
            </li>
          ))}
        </ul>
      )}
      {forumRulesAccepted(user) ? (
        <section className="mt-8 rounded-xl border border-border bg-surface p-5 sm:p-6">
          <h2 className="mb-4 font-display text-2xl text-white">{cat.warnings ? "Neue Warnung" : "Neues Thema"}</h2>
          <NewThreadForm categoryId={cat.id} warnings={cat.warnings} />
        </section>
      ) : <p className="mt-8 text-sm text-muted">Bitte akzeptiere auf der <Link href="/forum" className="text-gold underline">Forum-Startseite</Link> die (aktualisierten) Regeln, um Beiträge zu schreiben.</p>}
    </div>
  );
}
