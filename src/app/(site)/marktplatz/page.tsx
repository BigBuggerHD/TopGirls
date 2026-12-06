import { redirect } from "next/navigation";

/** Der Marktplatz ist nur für angemeldete Mitglieder und liegt im Dashboard. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = new URLSearchParams(Object.entries(await searchParams).filter(([, v]) => !!v) as [string, string][]);
  redirect(`/dashboard/marktplatz${sp.size ? `?${sp}` : ""}`);
}
