import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui/page-header";
import { ListingForm } from "@/components/marketplace/listing-form";
import { ApartmentObjectStep, ApartmentSteps } from "@/components/marketplace/apartment-form";
import { APARTMENT_CATEGORY_SLUG } from "@/lib/apartment";

export const metadata = { title: "Neues Inserat" };

/** Erst die Kategorie wählen; Apartmentvermietung hat ein eigenes Formular. */
export default async function NewListingPage({ searchParams }: { searchParams: Promise<{ kategorie?: string }> }) {
  await requirePermission("marketplace.post");
  const sp = await searchParams;
  const categories = await db.marketplaceCategory.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } });
  const chosen = categories.find((c) => c.slug === sp.kategorie);

  if (!chosen) {
    return (
      <div>
        <PageHeader title="Neues Marktplatz-Inserat" description="Was möchtest du inserieren?" />
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((c) => (
            <Link key={c.id} href={`/dashboard/marktplatz/neu?kategorie=${c.slug}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5 transition-colors hover:border-gold/50">
              <span>
                <span className="block font-display text-xl text-white">{c.name}</span>
                {c.description ? <span className="mt-1 block text-xs text-muted">{c.description}</span> : null}
              </span>
              <ChevronRight className="size-5 shrink-0 text-gold" />
            </Link>
          ))}
        </div>
      </div>
    );
  }

  const back = <Link href="/dashboard/marktplatz/neu" className="text-xs text-subtle hover:text-gold">← Andere Kategorie wählen</Link>;
  if (chosen.slug === APARTMENT_CATEGORY_SLUG) {
    return (
      <div>
        {back}
        <PageHeader title="Apartment inserieren" description="Zwei Schritte: Objekt beschreiben, dann Adresse & Kontaktdaten – danach ist dein Inserat sofort online." />
        <ApartmentSteps step={1} />
        <section className="rounded-xl border border-border bg-surface p-5 sm:p-8">
          <h2 className="mb-6 font-display text-2xl text-white">Objekt</h2>
          <ApartmentObjectStep images={[]} />
        </section>
      </div>
    );
  }
  return (
    <div>
      {back}
      <PageHeader title={`Neues Inserat: ${chosen.name}`} />
      <div className="rounded-xl border border-border bg-surface p-5 sm:p-8">
        <ListingForm listing={{ categoryId: chosen.id }} categories={categories.filter((c) => c.slug !== APARTMENT_CATEGORY_SLUG)} />
      </div>
    </div>
  );
}
