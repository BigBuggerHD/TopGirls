"use client";
import { useEffect } from "react";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global {
  interface Window { __tgInstallPrompt?: InstallPromptEvent | null }
}

/**
 * Registriert den Service Worker der Web-App und merkt sich das Installations-Angebot des Browsers
 * (kommt oft schon auf der ersten Seite – der Button im Dashboard greift später darauf zurück).
 */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const onPrompt = (e: Event) => {
      e.preventDefault(); // eigene Schaltfläche statt Browser-Hinweis
      window.__tgInstallPrompt = e as InstallPromptEvent;
      window.dispatchEvent(new Event("tg-install-available"));
    };
    const onInstalled = () => { window.__tgInstallPrompt = null; window.dispatchEvent(new Event("tg-installed")); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  return null;
}
