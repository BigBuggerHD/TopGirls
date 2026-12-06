import Link from "next/link";
import { cn } from "@/lib/utils";

/** Reiter im Dashboard-Marktplatz: alle Inserate durchsuchen / eigene Inserate verwalten. */
export function MarketplaceTabs({ active }: { active: "alle" | "meine" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined}
      className={cn("rounded-full px-4 py-1.5 text-sm transition-colors", on ? "bg-gold/15 text-gold" : "text-muted hover:text-foreground")}>
      {label}
    </Link>
  );
  return (
    <div className="mb-6 flex gap-1 border-b border-border pb-3">
      {tab("/dashboard/marktplatz", "Alle Inserate", active === "alle")}
      {tab("/dashboard/marktplatz/meine", "Meine Inserate", active === "meine")}
    </div>
  );
}
