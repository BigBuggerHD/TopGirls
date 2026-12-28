import Link from "next/link";
import { MapPin, Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { runHousekeeping } from "@/lib/housekeeping";
import { formatDate, formatEuro } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AdSlot } from "@/components/ads/ad-banner";
import { MarketplaceTabs } from "@/components/marketplace/tabs";
import { cn } from "@/lib/utils";
import { mediaUrl } from "@/lib/media";
import { APARTMENT_CATEGORY_SLUG, OBJECT_TYPES, RENTAL_TYPES, labelOf } from "@/lib/apartment";

export const metadata = { title: "Marktplatz" };

/** Marktplatz – nur für angemeldete Mitglieder (Inserenten), daher im Dashboard. */
export default async function MarketplacePage({ searchParams }: { searchParams: Promise<{ kategorie?: string; q?: string; stadt?: string }> }) {
  await requirePermission("marketplace.post", "/dashboard/marktplatz");
  await runHousekeeping();
  const sp = await searchParams;
  const categories = await db.marketplaceCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const cat = categories.find((c) => c.slug === sp.kategorie);
  const q = (sp.q ?? "").slice(0, 80);
  const listings = await db.marketplaceListing.findMany({
    where: {
      status: "PUBLISHED", owner: { status: "ACTIVE" },
      ...(cat ? { categoryId: cat.id } : {}),
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { description: { contains: q, mode: "insensitive" } }] } : {}),
      // Stadt, PLZ oder Bezirk
      ...(sp.stadt ? { AND: [{ OR: (["city", "postalCode", "district"] as const).map((f) => ({ [f]: { contains: sp.stadt!.slice(0, 80), mode: "insensitive" as const } })) }] } : {}),
    },
    include: { category: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { thumbKey: true } } },
    orderBy: { publishedAt: "desc" },
    take: 60,
  });
  const base = "/dashboard/marktplatz";
  return (
    <div>
      <PageHeader title="Marktplatz" description="Apartmentvermietung, Stellenanzeigen, Agenturangebote und weitere Geschäftsanzeigen – nur für Mitglieder sichtbar."
        actions={<Button asChild><Link href={`${base}/neu`}><Plus /> Inserat aufgeben</Link></Button>} />
      <MarketplaceTabs active="alle" />
      <AdSlot location="MARKETPLACE_TOP" className="mb-6" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={base} className={cn("rounded-full border px-3 py-1.5 text-xs", !cat ? "border-gold bg-gold/10 text-gold" : "border-border text-muted hover:text-foreground")}>Alle</Link>
        {categories.map((c) => (
          <Link key={c.id} href={`${base}?kategorie=${c.slug}`} className={cn("rounded-full border px-3 py-1.5 text-xs", cat?.id === c.id ? "border-gold bg-gold/10 text-gold" : "border-border text-muted hover:text-foreground")}>{c.name}</Link>
        ))}
      </div>
      <form className="mb-6 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        {cat ? <input type="hidden" name="kategorie" value={cat.slug} /> : null}
        <Input name="q" defaultValue={q} placeholder="Suchbegriff" aria-label="Suchbegriff" />
        <Input name="stadt" defaultValue={sp.stadt ?? ""} placeholder="Stadt, PLZ oder Bezirk" aria-label="Stadt, PLZ oder Bezirk" />
        <Button type="submit">Suchen</Button>
      </form>
      {listings.length === 0 ? <EmptyState title="Keine Inserate gefunden" /> : (
        <div className="grid gap-4 xl:grid-cols-2">
          {listings.map((l) => (
            <Link key={l.id} href={`${base}/${l.id}`} className="flex gap-4 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-gold/50 sm:p-5">
              {l.images[0] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(l.images[0].thumbKey)!} alt="" className="aspect-[4/3] w-28 shrink-0 self-start rounded-lg object-cover sm:w-40" />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] uppercase tracking-wider text-gold">{l.category.name}{l.objectType ? ` · ${labelOf(OBJECT_TYPES, l.objectType)}` : ""}</p>
                <p className="mt-2 font-display text-2xl text-white">{l.title}</p>
                {l.category.slug === APARTMENT_CATEGORY_SLUG ? (
                  <p className="mt-2 text-sm text-muted">{l.rentalTypes.map((r) => labelOf(RENTAL_TYPES, r)).join(" · ")}</p>
                ) : (
                  <p className="mt-2 line-clamp-2 text-sm text-muted">{l.description}</p>
                )}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-subtle">
                  <span className="flex items-center gap-1"><MapPin className="size-3" /> {[l.district, l.city].filter(Boolean).join(", ")} · {formatDate(l.publishedAt)}</span>
                  {l.category.slug === APARTMENT_CATEGORY_SLUG ? <span className="text-gold">Preise nach Absprache</span>
                    : l.priceCents != null ? <span className="text-sm text-gold">{formatEuro(l.priceCents)} {l.priceUnit}</span> : null}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
