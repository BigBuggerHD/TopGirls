import type { MetadataRoute } from "next";

/** Installierbare Web-App (PWA): startet direkt im Dashboard, eigenes Fenster ohne Browserleisten. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: "Top Girls",
    short_name: "Top Girls",
    description: "Dein Top-Girls-Dashboard: Sedcards, Anzeigen, Marktplatz und Benachrichtigungen.",
    lang: "de",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#0D0D0D",
    theme_color: "#0D0D0D",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
