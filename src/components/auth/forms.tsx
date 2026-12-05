"use client";
import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { loginAction, registerAction, requestPasswordResetAction, resetPasswordAction } from "@/actions/auth";
import { Input, Select, Checkbox } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton } from "@/components/ui/form";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  // E-Mail bleibt nach einem Fehlversuch stehen (React setzt das Formular nach dem Absenden sonst zurück)
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-Mail-Adresse" name="email" errors={state?.errors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state?.errors?.email} value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Passwort" name="password" errors={state?.errors?.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/passwort-vergessen" className="text-xs text-gold hover:underline">Passwort vergessen?</Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Anmeldung läuft …">Anmelden</SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, undefined);
  const e = state?.errors ?? {};
  const [email, setEmail] = useState("");
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  // Häkchen nach dem automatischen Zurücksetzen des Formulars wiederherstellen (neu einhängen mit gespeichertem Zustand)
  const [round, setRound] = useState(0);
  useEffect(() => { if (state) setRound((r) => r + 1); }, [state]);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="E-Mail-Adresse" name="email" errors={e.email} required>
        <Input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(ev) => setEmail(ev.target.value)} />
      </Field>
      <Field label="Passwort" name="password" errors={e.password} required hint="Mind. 10 Zeichen, Groß-/Kleinbuchstaben und Ziffer.">
        <Input id="password" name="password" type="password" autoComplete="new-password" />
      </Field>
      <div className="space-y-3 rounded-lg border border-border bg-background-alt p-4 text-sm">
        <label className="flex items-start gap-3">
          <Checkbox key={`adult-${round}`} name="adult" className="mt-0.5" checked={adult} onChange={(ev) => setAdult(ev.target.checked)} />
          <span>Ich bestätige, dass ich mindestens 18 Jahre alt bin. <span className="text-gold">*</span></span>
        </label>
        {e.adult?.map((m) => <p key={m} className="text-xs text-danger">{m}</p>)}
        <label className="flex items-start gap-3">
          <Checkbox key={`terms-${round}`} name="terms" className="mt-0.5" checked={terms} onChange={(ev) => setTerms(ev.target.checked)} />
          <span>Ich akzeptiere die <Link href="/agb" target="_blank" className="text-gold underline">AGB</Link>, die <Link href="/richtlinien" target="_blank" className="text-gold underline">Richtlinien</Link> und habe die <Link href="/datenschutz" target="_blank" className="text-gold underline">Datenschutzerklärung</Link> gelesen. <span className="text-gold">*</span></span>
        </label>
        {e.terms?.map((m) => <p key={m} className="text-xs text-danger">{m}</p>)}
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Konto wird erstellt …">Konto erstellen</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordResetAction, undefined);
  const [email, setEmail] = useState("");
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <Field label="E-Mail-Adresse" name="email" errors={state?.errors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <SubmitButton className="w-full" pendingText="Wird gesendet …">Link anfordern</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Field label="Neues Passwort" name="password" errors={state?.errors?.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" />
      </Field>
      <Field label="Passwort wiederholen" name="passwordConfirm" errors={state?.errors?.passwordConfirm}>
        <Input id="passwordConfirm" name="passwordConfirm" type="password" autoComplete="new-password" />
      </Field>
      <SubmitButton className="w-full">Passwort speichern</SubmitButton>
    </form>
  );
}
