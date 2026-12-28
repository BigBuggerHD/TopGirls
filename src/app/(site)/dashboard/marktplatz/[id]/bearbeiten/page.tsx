import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { PageHeader } from "@/components/ui/page-header";
import { ListingForm } from "@/components/marketplace/listing-form";
import { ApartmentContactStep, ApartmentObjectStep, ApartmentSteps } from "@/components/marketplace/apartment-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { APARTMENT_CATEGORY_SLUG, APARTMENT_STEPS } from "@/lib/apartment";

export const metadata = { title: "Inserat bearbeiten" };

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ schritt?: string }> }) {
  const user = await requirePermission("marketplace.post");
  const { id } = await params;
  const listing = await db.marketplaceListing.findFirst({
    where: { id, ownerId: user.id },
    include: { category: true, images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!listing || listing.status === "REMOVED") notFound();

  if (listing.category.slug === APARTMENT_CATEGORY_SLUG) {
    const images = listing.images.map((i) => ({
      id: i.id, thumb: mediaUrl(i.thumbKey)!, original: mediaUrl(i.originalKey ?? i.storageKey)!,
      crop: (i.crop as { x: number; y: number; width: number; height: number } | null) ?? null,
    }));
    const step = (await searchParams).schritt === "2" ? 2 : 1;
    const draft = listing.status !== "PUBLISHED";
    return (
      <div>
        <PageHeader title={listing.title || "Apartment-Inserat"} description="Apartmentvermietung"
          actions={listing.status === "PUBLISHED" ? <Button asChild variant="outline" size="sm"><Link href={`/dashboard/marktplatz/${listing.id}`}>Inserat ansehen</Link></Button> : undefined} />
        {draft ? (
          <Alert variant="info" className="mb-6">{listing.status === "EXPIRED" ? "Dein Inserat ist abgelaufen." : "Dein Inserat ist noch nicht online."} Fülle Schritt 2 „Adresse & Kontaktdaten“ aus und klicke auf „Inserat veröffentlichen“.</Alert>
        ) : (
          <Alert variant="info" className="mb-6">Dein Inserat ist online. Änderungen sind nach dem Speichern sofort sichtbar.</Alert>
        )}
        <ApartmentSteps step={step} listingId={listing.id} />
        <section className="rounded-xl border border-border bg-surface p-5 sm:p-8">
          <h2 className="mb-6 font-display text-2xl text-white">{APARTMENT_STEPS[step - 1]}</h2>
          {step === 1 ? <ApartmentObjectStep key="s1" listing={listing} images={images} /> : <ApartmentContactStep key="s2" listing={listing} />}
        </section>
      </div>
    );
  }
  const categories = await db.marketplaceCategory.findMany({ where: { active: true, slug: { not: APARTMENT_CATEGORY_SLUG } }, orderBy: { sortOrder: "asc" } });
  return (
    <div>
      <PageHeader title="Inserat bearbeiten" description="Bereits geprüfte Inserate bleiben nach Änderungen online." />
      <div className="rounded-xl border border-border bg-surface p-5 sm:p-8"><ListingForm listing={listing} categories={categories} /></div>
    </div>
  );
}
