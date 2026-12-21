"use client";
import { useEffect, useState } from "react";
import { MonitorDown } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type Help = "safari" | "firefox" | "chrome";

/**
 * „App installieren“ (Dashboard-Menü, nur am Computer):
 * Chrome/Edge – Installationsfrage des Browsers; Safari/Firefox – kurze Anleitung.
 * Ausgeblendet auf Handy/Tablet und wenn die App bereits geöffnet/installiert ist.
 */
export function InstallAppButton() {
  const [visible, setVisible] = useState(false);
  const [help, setHelp] = useState<Help | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const mobile = window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    setVisible(!standalone && !mobile);
    const hide = () => setVisible(false);
    window.addEventListener("tg-installed", hide);
    return () => window.removeEventListener("tg-installed", hide);
  }, []);

  async function install() {
    const prompt = window.__tgInstallPrompt;
    if (prompt) {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      window.__tgInstallPrompt = null;
      if (outcome === "accepted") setVisible(false);
      return;
    }
    const ua = navigator.userAgent;
    setHelp(/Firefox\//.test(ua) ? "firefox" : /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua) ? "safari" : "chrome");
  }

  if (!visible) return null;
  return (
    <>
      <button type="button" onClick={install}
        className="mt-2 hidden w-full items-center gap-3 rounded-lg border border-dashed border-gold/40 px-3 py-2.5 text-sm text-gold transition-colors hover:bg-gold/10 lg:flex">
        <MonitorDown className="size-4 shrink-0" />
        <span className="whitespace-nowrap">App installieren</span>
      </button>
      <Dialog open={!!help} onOpenChange={(o) => !o && setHelp(null)}>
        <DialogContent title="Top Girls als App installieren" description="So legst du die App auf deinem Computer an – sie öffnet sich danach direkt in deinem Dashboard.">
          {help === "safari" ? (
            <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/90">
              <li>In Safari oben im Menü auf <strong>Ablage</strong> klicken.</li>
              <li><strong>Zum Dock hinzufügen …</strong> wählen und bestätigen.</li>
            </ol>
          ) : help === "firefox" ? (
            <p className="text-sm text-foreground/90">Firefox kann leider keine Web-Apps installieren. Öffne Top Girls in <strong>Chrome</strong> oder <strong>Edge</strong> und klicke dort erneut auf „App installieren“.</p>
          ) : (
            <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/90">
              <li>Rechts in der Adressleiste auf das <strong>Installieren-Symbol</strong> (Bildschirm mit Pfeil) klicken.</li>
              <li>Oder im Browser-Menü (drei Punkte) <strong>„Streamen, speichern und teilen“ → „Seite als App installieren“</strong> (Chrome) bzw. <strong>„Apps“ → „Diese Website als App installieren“</strong> (Edge) wählen.</li>
              <li>Ist die App schon installiert, findest du sie im Startmenü bzw. im Launchpad.</li>
            </ol>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
