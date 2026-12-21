# Sicherheit & Datenschutz

| Maßnahme | Umsetzung |
|---|---|
| Passwörter | Argon2id (m=19 MiB, t=2, p=1); Mindestanforderungen; konstante Antwortzeit bei unbekannten Konten |
| Sessions | 32-Byte-Zufallstoken, nur SHA-256-Hash in der DB; httpOnly, Secure (Prod), SameSite=Lax; 30 Tage gleitend; Beenden bei Passwort-Reset, Sperrung, Rollenwechsel |
| Brute Force | Rate Limits pro IP und E-Mail; Kontosperre nach 10 Fehlversuchen für 30 Minuten |
| CSRF | Server Actions (Next.js-Origin-Prüfung); Route Handler mit Origin-Check; SameSite-Cookies |
| XSS | React-Escaping, kein `dangerouslySetInnerHTML`; E-Mail-Vorlagen escapen; strenge Security-Header (CSP, X-Frame-Options, nosniff, Referrer-Policy, HSTS) |
| SQL-Injection | Prisma (parametrisiert); Raw-Queries ausschließlich als Tagged Templates |
| Eingaben | Zod-Validierung aller Formulare und APIs |
| Open Redirect | `safeRedirectPath()`; Werbe-Klicks nur zu internen Pfaden oder https-Zielen aus geprüften Buchungen |
| Uploads | Größenlimit, Magic Bytes, Pixel-Limit, Neu-Encodierung (Entfernung von EXIF/GPS), private Ablage, Auslieferung mit Zugriffsprüfung und `nosniff`. Sedcard-Bilder: Ausschnitt (3:4) wählt die Inhaberin selbst; das unbeschnittene Original (ebenfalls neu encodiert) ist nur für Inhaberin und Team abrufbar, ohne Cache, und wird mit dem Bild gelöscht |
| Zugriffskontrolle | RBAC (`src/lib/rbac.ts`) in allen Layouts, Actions und APIs; Eigentumsprüfung bei allen Objekten |
| Protokollierung | Audit-Log für Anmeldungen, Moderations- und Admin-Aktionen, Token-Buchungen, Datenexporte (IP nur als gekürzter, gesalzener Hash) |
| DSGVO | Datenexport (Art. 15/20), Kontolöschung mit Anonymisierung (Art. 17), Löschung von Ausweisdokumenten nach Prüfung, nur technisch notwendige Cookies, aggregierte Statistiken |
| Telefonnummern | Bestätigung per 6-stelligem SMS-Code (10 Min. gültig, max. 5 Versuche, nur HMAC-Hash gespeichert; 1 Code/Minute, 5/Stunde je Sedcard). Öffentlich nur bestätigte Nummern; bei Änderung neue Bestätigung nötig |
| Adresse | Existenzprüfung über OpenStreetMap/Nominatim (Straße + PLZ + Stadt; nicht gefunden = Speichern nicht möglich; Dienst nicht erreichbar = keine Blockade). Straße/Hausnr. nur öffentlich bei „Adresse anzeigen“, sonst nur Bezirk + Stadt |
| Echtheit | Pflicht vor jeder Veröffentlichung: Team bestätigt die Echtheit (Sichtung der Bilder oder Echtheits-Video über Einmal-Link). Link nur als Hash gespeichert; Video privat, nach Prüfung gelöscht; Standort nur als nächstgelegene Stadt (keine Koordinaten), ebenfalls gelöscht; internes Echtheitsfoto nur für das Team. Kamera/Standort sind per Permissions-Policy nur auf `/echtheit/*` erlaubt |
| Missbrauchsschutz | Echtheitsprüfung, Einwilligungsnachweise, Meldeverfahren (4 Gründe, Priorisierung, keine automatische Sperrung), Bild-Hash-Sperrliste, Inhaltsfilter, Blockieren in Nachrichten |

## Für den Produktivbetrieb

- Alle Secrets neu erzeugen; `PAYMENT_SANDBOX=false`.
- SMS-Anbieter in `src/lib/sms.ts` anbinden (bis dahin ist der SMS-Versand in Produktion deaktiviert).
- Rate Limiting auf Redis umstellen, `/api/cron` regelmäßig aufrufen (`CRON_SECRET`).
- S3-Bucket privat, serverseitige Verschlüsselung, Lifecycle für `private/`.
- Backups, Monitoring, Penetrationstest, nonce-basierte CSP.
- Verarbeitungsverzeichnis, DSFA (Art. 35 DSGVO – Art.-9-Daten!), AV-Verträge.
