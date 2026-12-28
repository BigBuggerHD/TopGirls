import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { PageHeader } from "@/components/ui/page-header";
import { ListingForm } from "@/components/marketplace/listing-form";
import { ApartmentForm } from "@/components/marketplace/apartment-form";
import { APARTMENT_CATEGORY_SLUG } from "@/lib/apartment";

export const metadata = { title: "Inserat bearbeiten" };

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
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
    return (
      <div>
        <PageHeader title="Apartment-Inserat bearbeiten" description="Änderungen sind nach dem Speichern sofort online." />
        <ApartmentForm listing={listing} images={images} />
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
