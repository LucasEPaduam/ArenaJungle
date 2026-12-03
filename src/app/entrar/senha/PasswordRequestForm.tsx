"use client";
import { useActionState } from "react";
import { FormError } from "@/components/FormError";
import { PASSWORD_REQUEST_NOTICE } from "@/lib/auth";
import { requestPassword, type PasswordRequestState } from "../actions";

export function PasswordRequestForm() {
  const [state, action, pending] = useActionState(requestPassword, {} as PasswordRequestState);
  if (state.sent) return <p role="status" className="mt-5 rounded-md bg-surface-2 p-4 text-sm">{PASSWORD_REQUEST_NOTICE}</p>;
  return (
    <>
      {state.error && <FormError>{state.error}</FormError>}
      <form action={action} className="mt-5 space-y-4">
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" />
        </div>
        <button className="btn btn-primary w-full" disabled={pending}>{pending ? "Enviando…" : "Enviar e-mail"}</button>
      </form>
    </>
  );
}
