"use client";
import { useState } from "react";

/** Campo de senha com opção de mostrar. `autoComplete` certo = o gerenciador de senhas funciona. */
export function PasswordField({ id, label, autoComplete, minLength }: { id: string; label: string; autoComplete: "current-password" | "new-password"; minLength?: number }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="flex gap-2">
        <input id={id} name={id} type={visible ? "text" : "password"} required minLength={minLength} autoComplete={autoComplete}
          autoCapitalize="none" spellCheck={false} className="input min-w-0 flex-1" />
        <button type="button" className="btn btn-ghost btn-sm w-24 shrink-0" aria-controls={id} aria-pressed={visible}
          aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`} onClick={() => setVisible((v) => !v)}>
          {visible ? "Ocultar" : "Mostrar"}
        </button>
      </div>
    </div>
  );
}
