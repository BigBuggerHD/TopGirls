import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Mail, MapPin, MessageCircle, Pencil, Phone, Send } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatDate, formatEuro } from "@/lib/format";
import { mediaUrl } from "@/lib/media";
import { formatPhone } from "@/lib/phone";
import { telegramLink, whatsappLink, WHATSAPP_GREETING_LISTING } from "@/lib/messenger";
import {
  APARTMENT_CATEGORY_SLUG, BED_SIZES, FEATURE_GROUPS, PETS, RENTAL_TYPES, SMOKING, UNIT_TYPES, labelOf,
} from "@/lib/apartment";
import { ReportDialog } from "@/components/report/report-dialog";
import { Gallery } from "@/components/profiles/gallery";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Marktplatz-Inserat" };

/** Inserat ansehen – nur für angemeldete Mitglieder. Eigene (auch noch nicht freigegebene) Inserate sind für die Inhaberin sichtbar. */
export default async function ListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ gespeichert?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requirePermission("marketplace.post", `/dashboard/marktplatz/${id}`);
  const l = await db.marketplaceListing.findFirst({
    where: { id, OR: [{ status: "PUBLISHED", owner: { status: "ACTIVE" } }, { ownerId: user.id }] },
    include: { category: true, images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!l) notFound();
  const own = l.ownerId === user.id;
  const apartment = l.category.slug === APARTMENT_CATEGORY_SLUG;

  const phone = l.contactPhone;
  const wa = l.whatsappEnabled ? (l.whatsappPhone ?? phone) : null;
  const tg = l.telegramEnabled ? telegramLink(phone, l.telegramUsername) : null;
  const contact = (
    <div className="flex flex-wrap gap-3">
      {phone ? <Button asChild><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone /> {formatPhone(phone)}</a></Button> : null}
      {wa ? <Button asChild variant="outline"><a href={whatsappLink(wa, WHATSAPP_GREETING_LISTING)} target="_blank" rel="noopener noreferrer nofollow"><MessageCircle /> WhatsApp</a></Button> : null}
      {tg ? <Button asChild variant="outline"><a href={tg} target="_blank" rel="noopener noreferrer nofollow"><Send /> Telegram</a></Button> : null}
      {l.contactEmail ? <Button asChild variant={phone ? "outline" : "default"}><a href={`mailto:${l.contactEmail}`}><Mail /> E-Mail senden</a></Button> : null}
      {own && l.status !== "REMOVED" ? <Button asChild variant="ghost"><Link href={`/dashboard/marktplatz/${l.id}/bearbeiten`}><Pencil /> Bearbeiten</Link></Button> : null}
    </div>
  );
  const footer = (
    <div className="mt-10 flex justify-between border-t border-border pt-4 text-xs text-subtle">
      <span>Gültig bis {formatDate(l.expiresAt)}</span>
      {!own ? <ReportDialog targetType="LISTING" targetId={l.id} loggedIn /> : null}
    </div>
  );
  const saved = sp.gespeichert && own ? <Alert variant="success" className="mb-6">{apartment ? "Gespeichert. Dein Inserat ist online." : "Änderungen gespeichert. Dein Inserat bleibt online."}</Alert> : null;

  if (!apartment) {
    return (
      <div className="max-w-4xl">
        {saved}
        <Link href={`/dashboard/marktplatz?kategorie=${l.category.slug}`} className="text-xs text-subtle hover:text-gold">← {l.category.name}</Link>
        <h1 className="mt-3 font-display text-4xl text-white">{l.title}</h1>
        <p className="mt-2 flex flex-wrap gap-4 text-sm text-muted"><span className="flex items-center gap-1"><MapPin className="size-4 text-gold" /> {l.city}</span></p>
        {l.priceCents != null ? <p className="mt-4 text-2xl text-gold">{formatEuro(l.priceCents)} <span className="text-sm text-muted">{l.priceUnit}</span></p> : null}
        <div className="gold-hairline my-8" />
        <div className="whitespace-pre-line text-sm leading-relaxed text-foreground/85">{l.description}</div>
        <div className="mt-8">{contact}</div>
        {footer}
      </div>
    );
  }

  // ── Apartmentvermietung ──
  const address = l.showAddress && l.street
    ? `${l.street} ${l.houseNumber ?? ""}, ${l.postalCode ?? ""} ${l.city}${l.district ? ` (${l.district})` : ""}`
    : [l.district, [l.postalCode, l.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const facts = [
    ["Größe", labelOf(UNIT_TYPES, l.unitType)],
    ["Bettgröße", labelOf(BED_SIZES, l.bedSize)],
    ["Haustiere", labelOf(PETS, l.pets)],
    ["Rauchen", labelOf(SMOKING, l.smoking)],
  ].filter((f): f is [string, string] => !!f[1]);
  const groups = FEATURE_GROUPS.map((g) => ({ ...g, options: g.options.filter((o) => l.features.includes(o.value)) })).filter((g) => g.options.length);
  const images = l.images.map((i) => ({ id: i.id, src: mediaUrl(i.storageKey)!, thumb: mediaUrl(i.thumbKey)! }));

  return (
    <div className="max-w-5xl">
      {saved}
      {own && l.status !== "PUBLISHED" && l.status !== "REMOVED" ? (
        <Alert variant="info" className="mb-6">Dieses Inserat ist noch nicht online. <Link href={`/dashboard/marktplatz/${l.id}/bearbeiten?schritt=2`} className="text-gold underline">Adresse & Kontaktdaten ausfüllen und veröffentlichen</Link></Alert>
      ) : null}
      <Link href={`/dashboard/marktplatz?kategorie=${l.category.slug}`} className="text-xs text-subtle hover:text-gold">← {l.category.name}</Link>
      <div className="mt-3 grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="self-start"><Gallery name={l.title} images={images} aspect="aspect-[4/3]" /></div>
        {/* Wie bei der Sedcard: Name, Adresse – Trennstrich – Kontakt */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{l.category.name}</Badge>
            {l.unitType ? <Badge variant="rose">{labelOf(UNIT_TYPES, l.unitType)}</Badge> : null}
          </div>
          <h1 className="mt-4 font-display text-5xl text-white">{l.title}</h1>
          {address ? <p className="mt-3 flex items-start gap-1.5 text-sm text-muted"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" /> {address}</p> : null}

          <div className="gold-hairline my-8" />

          <section>
            <h2 className="mb-4 font-display text-2xl text-white">Kontakt</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {phone ? <Button asChild size="lg" className="w-full"><a href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone /> {formatPhone(phone)}</a></Button> : null}
              {wa ? <Button asChild size="lg" variant="outline" className="w-full"><a href={whatsappLink(wa, WHATSAPP_GREETING_LISTING)} target="_blank" rel="noopener noreferrer nofollow"><MessageCircle /> WhatsApp</a></Button> : null}
              {tg ? <Button asChild size="lg" variant="outline" className="w-full"><a href={tg} target="_blank" rel="noopener noreferrer nofollow"><Send /> Telegram</a></Button> : null}
              {l.contactEmail ? <Button asChild size="lg" variant="outline" className="w-full"><a href={`mailto:${l.contactEmail}`}><Mail /> E-Mail senden</a></Button> : null}
            </div>
            {!phone && !wa && !tg && !l.contactEmail ? <p className="text-sm text-subtle">Noch keine Kontaktdaten hinterlegt.</p> : null}
            {own && l.status !== "REMOVED" ? (
              <Button asChild variant="ghost" size="sm" className="mt-4"><Link href={`/dashboard/marktplatz/${l.id}/bearbeiten`}><Pencil /> Inserat bearbeiten</Link></Button>
            ) : null}
          </section>
        </div>
      </div>

      <section className="mt-12">
        <h2 className="font-display text-2xl text-white">Vermietung</h2>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {l.rentalTypes.map((r) => <span key={r} className="rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-sm text-foreground">{labelOf(RENTAL_TYPES, r)}</span>)}
          <span className="ml-1 text-sm text-gold">Preise individuell nach Absprache</span>
        </div>
      </section>

      {facts.length ? (
        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {facts.map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border bg-surface px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wider text-subtle">{k}</dt>
              <dd className="mt-1 text-sm text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {groups.length ? (
        <section className="mt-10">
          <h2 className="font-display text-2xl text-white">Ausstattung</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <div key={g.key} className="rounded-xl border border-border bg-surface p-4">
                <h3 className="text-xs uppercase tracking-wider text-gold">{g.label}</h3>
                <ul className="mt-3 space-y-1.5">
                  {g.options.map((o) => <li key={o.value} className="flex items-center gap-2 text-sm text-foreground/90"><Check className="size-4 shrink-0 text-gold" /> {o.label}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {l.description ? (
        <section className="mt-10">
          <h2 className="font-display text-2xl text-white">Sonstiges</h2>
          <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/85">{l.description}</div>
        </section>
      ) : null}
      {footer}
    </div>
  );
}
