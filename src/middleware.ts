import { NextResponse, type NextRequest } from "next/server";
import { AGE_COOKIE, isAgeGateExempt, isAllowedWhenDenied, verifyAgeCookie } from "@/lib/age-gate";

/**
 * Serverseitiger 18+-Zugriffsschutz für ALLE Seiten- und API-Aufrufe.
 * Ohne gültiges, signiertes Cookie gibt es keine Inhalte – auch nicht über direkte URLs oder die API.
 */
/** Weiter mit der aufgerufenen Adresse als Header – Layouts nutzen sie z. B. als Rücksprung nach dem Login. */
function pass(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const status = await verifyAgeCookie(req.cookies.get(AGE_COOKIE)?.value);
  const isApi = pathname.startsWith("/api/");

  if (status === "denied") {
    if (isAllowedWhenDenied(pathname)) return pass(req);
    if (isApi) return NextResponse.json({ error: "Zugang verweigert (unter 18)." }, { status: 403 });
    return NextResponse.redirect(new URL("/zugang-verweigert", req.url));
  }

  if (status === "ok") {
    if (pathname === "/altersabfrage") return NextResponse.redirect(new URL("/", req.url));
    return pass(req);
  }

  // Keine Bestätigung
  if (isAgeGateExempt(pathname)) return pass(req);
  if (isApi) return NextResponse.json({ error: "Altersbestätigung erforderlich." }, { status: 403 });

  const url = new URL("/altersabfrage", req.url);
  const next = pathname + search;
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
