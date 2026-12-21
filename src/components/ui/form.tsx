"use client";
import * as React from "react";
import { startTransition, useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "./button";
import { Label } from "./label";
import { Alert } from "./alert";
import type { ActionState } from "@/lib/validation";

/**
 * Wie useActionState – aber das Formular wird nach dem Absenden NICHT automatisch geleert.
 * Bei Fehlern bleiben alle Eingaben stehen und müssen nur ergänzt werden.
 * Verwendung: <form onSubmit={onSubmit}> … <SubmitButton pending={pending}> …
 */
export function useKeepingAction(action: (state: ActionState, fd: FormData) => Promise<ActionState>, opts: { resetOnSuccess?: boolean } = {}) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const form = React.useRef<HTMLFormElement | null>(null);
  // Optional: nach ERFOLG leeren (z. B. Forum-Antwort, Passwortänderung)
  React.useEffect(() => {
    if (opts.resetOnSuccess && state?.ok) form.current?.reset();
  }, [state, opts.resetOnSuccess]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    form.current = e.currentTarget;
    // Der geklickte Button (z. B. „Speichern & weiter“ mit name/value) wird mitgesendet
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const fd = new FormData(e.currentTarget, submitter);
    startTransition(() => dispatch(fd));
  };
  return [state, onSubmit, pending] as const;
}

export function SubmitButton({ children, pendingText = "Wird gespeichert …", pending: pendingProp, ref, ...props }: ButtonProps & { pendingText?: string; pending?: boolean; ref?: React.Ref<HTMLButtonElement> }) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <Button ref={ref} type="submit" disabled={pending || props.disabled} aria-busy={pending} {...props}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {pending ? pendingText : children}
    </Button>
  );
}

export function Field({ label, name, errors, hint, children, required }: { label: string; name: string; errors?: string[]; hint?: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>
        {label}
        {required ? <span className="ml-0.5 text-gold" aria-hidden>*</span> : null}
      </Label>
      {children}
      {hint && !errors?.length ? <p className="text-xs text-subtle">{hint}</p> : null}
      {errors?.map((e) => (
        <p key={e} id={`${name}-error`} className="text-xs text-danger">{e}</p>
      ))}
    </div>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state?.message) return null;
  return <Alert variant={state.ok ? "success" : "error"}>{state.message}</Alert>;
}
