/*
 * Service Worker der Top-Girls-Web-App.
 * Bewusst schlicht: Es wird nichts zwischengespeichert (Inhalte kommen immer frisch vom Server).
 * Nur wenn beim Öffnen einer Seite keine Internetverbindung besteht, erscheint ein Hinweis.
 */
const OFFLINE_HTML = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Keine Verbindung – Top Girls</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0D0D0D;color:#e5e5e5;font-family:system-ui,sans-serif;text-align:center;padding:24px}
h1{color:#F3C2C6;font-family:Georgia,serif;font-weight:400;font-size:2rem;margin:0 0 .5rem}button{margin-top:1.5rem;background:#F3C2C6;color:#0D0D0D;border:0;border-radius:8px;padding:.75rem 1.5rem;font-size:1rem;cursor:pointer}</style></head>
<body><div><h1>Keine Internetverbindung</h1><p>Top Girls ist gerade nicht erreichbar. Bitte prüfe deine Verbindung.</p><button onclick="location.reload()">Erneut versuchen</button></div></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return; // alles andere läuft unverändert über das Netz
  event.respondWith(
    fetch(event.request).catch(() => new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" } })),
  );
});
