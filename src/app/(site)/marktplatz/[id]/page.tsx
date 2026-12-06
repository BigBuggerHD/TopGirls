import { redirect } from "next/navigation";

/** Inserate sind nur für angemeldete Mitglieder sichtbar (Dashboard). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/dashboard/marktplatz/${(await params).id}`);
}
