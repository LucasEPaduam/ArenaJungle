"use client";
import Link from "next/link";
import { useActionState } from "react";
import { FormError } from "@/components/FormError";
import { PasswordField } from "@/components/PasswordField";
import { passwordLogin, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(passwordLogin, {} as LoginState);
  return (
    <>
      {state.error && <FormError>{state.error}</FormError>}
      <form action={action} className="mt-5 space-y-4">
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" required autoComplete="email" defaultValue={state.email} className="input" />
        </div>
        <PasswordField id="password" label="Senha" autoComplete="current-password" />
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
      </form>
      <div className="mt-4 flex flex-col items-center gap-2 text-sm">
        <Link href="/entrar/senha?modo=primeiro" className="font-semibold text-link underline">Primeiro acesso? Crie sua senha</Link>
        <Link href="/entrar/senha" className="font-semibold text-link underline">Esqueci minha senha</Link>
      </div>
    </>
  );
}
