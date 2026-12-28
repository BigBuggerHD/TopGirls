"use client";
import { ShieldCheck } from "lucide-react";
import { createThreadAction, replyAction } from "@/actions/forum";
import { Field, FormMessage, SubmitButton, useKeepingAction } from "@/components/ui/form";
import { Input, Textarea } from "@/components/ui/input";

/** Hinweis unter dem Eingabefeld: was beim Absenden verdeckt wird. */
function PrivacyHint() {
  return (
    <p className="flex items-start gap-1.5 text-xs text-subtle">
      <ShieldCheck className="mt-px size-3.5 shrink-0 text-gold" />
      Datenschutz: Telefonnummern werden beim Absenden verdeckt, sichtbar bleiben nur die letzten 4 Ziffern (z. B. „xxx xxxx 5678“). E-Mail-Adressen werden entfernt.
    </p>
  );
}

export function NewThreadForm({ categoryId, warnings = false }: { categoryId: string; warnings?: boolean }) {
  const [state, onSubmit, pending] = useKeepingAction(createThreadAction, { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="categoryId" value={categoryId} />
      <Field label="Titel" name="title"><Input id="title" name="title" maxLength={120} placeholder={warnings ? "z. B. Kunde zahlt nicht" : undefined} /></Field>
      <Field label={warnings ? "Was ist passiert?" : "Beitrag"} name="body">
        <Textarea id="body" name="body" rows={6} maxLength={8000} placeholder={warnings ? "Beschreibe sachlich, was du selbst erlebt hast. Die Telefonnummer kannst du ganz eintragen – sie wird automatisch verdeckt." : undefined} />
      </Field>
      <PrivacyHint />
      <SubmitButton pending={pending} pendingText="Wird erstellt …">{warnings ? "Warnung veröffentlichen" : "Thema erstellen"}</SubmitButton>
    </form>
  );
}

export function ReplyForm({ threadId }: { threadId: string }) {
  const [state, onSubmit, pending] = useKeepingAction(replyAction, { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <FormMessage state={state} />
      <input type="hidden" name="threadId" value={threadId} />
      <label htmlFor="reply" className="text-sm font-medium">Antworten</label>
      <Textarea id="reply" name="body" rows={4} maxLength={8000} />
      <PrivacyHint />
      <SubmitButton pending={pending} pendingText="Wird gesendet …">Antwort veröffentlichen</SubmitButton>
    </form>
  );
}
