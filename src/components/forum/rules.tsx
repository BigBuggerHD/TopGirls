import { acceptForumRulesAction } from "@/actions/forum";
import { Button } from "@/components/ui/button";

export const FORUM_RULES = [
  "Datenschutz: Telefonnummern werden beim Absenden automatisch verdeckt – sichtbar bleiben nur die letzten 4 Ziffern (z. B. „xxx xxxx 5678“). E-Mail-Adressen und Kontodaten werden entfernt, Kennzeichen und Hausnummern unkenntlich gemacht. Die vollständigen Daten werden nicht gespeichert.",
  "Warnungen vor Kunden (z. B. unangenehmes Verhalten, nicht gezahlt) gehören in den Bereich „Warnungen“. Er ist nur für Inserentinnen mit veröffentlichter Sedcard sichtbar.",
  "Schreib nur, was du selbst erlebt hast – sachlich und wahrheitsgemäß, ohne Beleidigungen und ohne Gerüchte. Für falsche Behauptungen bist du selbst verantwortlich.",
  "Keine Fotos oder Wohnadressen von Kunden. Bei Straftaten wende dich an die Polizei (Notruf 110).",
  "Respektvoller Umgang, keine Diskriminierung, keine Werbung für illegale Angebote, keine Inhalte mit Bezug zu Minderjährigen.",
  "Warnungen werden nach 12 Monaten automatisch gelöscht. Beiträge mit möglichen Verstößen kannst du melden – das Team prüft und entfernt sie.",
];

export function ForumRules({ accepted, updated }: { accepted: boolean; updated?: boolean }) {
  return (
    <section className="rounded-xl border border-gold/30 bg-gold/5 p-5">
      <p className="mb-3 font-display text-xl text-white">Forenregeln</p>
      {!accepted && updated ? <p className="mb-3 text-sm text-gold">Die Regeln wurden geändert. Bitte lies sie und bestätige sie erneut.</p> : null}
      <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/85">{FORUM_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
      {!accepted ? <form action={acceptForumRulesAction} className="mt-4"><Button size="sm">Regeln akzeptieren</Button></form> : null}
    </section>
  );
}
