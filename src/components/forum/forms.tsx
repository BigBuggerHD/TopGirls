"use client";
import { createThreadAction, replyAction } from "@/actions/forum";
import { Field, FormMessage, SubmitButton, useKeepingAction } from "@/components/ui/form";
import { Input, Textarea } from "@/components/ui/input";

export function NewThreadForm({ categoryId }: { categoryId: string }) {
  const [state, onSubmit, pending] = useKeepingAction(createThreadAction, { resetOnSuccess: true });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormMessage state={state} />
      <input type="hidden" name="categoryId" value={categoryId} />
      <Field label="Titel" name="title"><Input id="title" name="title" maxLength={120} /></Field>
      <Field label="Beitrag" name="body"><Textarea id="body" name="body" rows={6} maxLength={8000} /></Field>
      <SubmitButton pending={pending} pendingText="Wird erstellt …">Thema erstellen</SubmitButton>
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
      <SubmitButton pending={pending} pendingText="Wird gesendet …">Antwort veröffentlichen</SubmitButton>
    </form>
  );
}
