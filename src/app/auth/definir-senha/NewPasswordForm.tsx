"use client";
import { useActionState } from "react";
import { FormError } from "@/components/FormError";
import { PasswordField } from "@/components/PasswordField";
import { MIN_PASSWORD } from "@/lib/auth";
import { savePassword, type NewPasswordState } from "./actions";

export function NewPasswordForm({ tokenHash, email, initialError }: { tokenHash?: string; email?: string; initialError?: string }) {
  const [state, action, pending] = useActionState(savePassword, { error: initialError } as NewPasswordState);
  return (
    <>
      {state.error && <FormError>{state.error}</FormError>}
      <form action={action} className="mt-5 space-y-4">
        {tokenHash && <input type="hidden" name="token_hash" value={tokenHash} />}
        {/* ajuda o gerenciador de senhas a saber de qual conta é a senha */}
        {email && <input type="email" value={email} readOnly autoComplete="username" className="input" aria-label="E-mail" />}
        <PasswordField id="password" label="Nova senha" autoComplete="new-password" minLength={MIN_PASSWORD} />
        <PasswordField id="confirmation" label="Confirme a senha" autoComplete="new-password" minLength={MIN_PASSWORD} />
        <p className="hint">Use pelo menos {MIN_PASSWORD} caracteres.</p>
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Salvando…" : "Salvar senha e entrar"}</button>
      </form>
    </>
  );
}
