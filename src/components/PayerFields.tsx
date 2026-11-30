"use client";

import { useState } from "react";
import type { Payer } from "@/lib/types";

/** Quem paga pelo aluno: ele mesmo, um pagador existente (editável) ou um novo. */
export function PayerFields({ payers, current = "" }: { payers: Payer[]; current?: string }) {
  const [choice, setChoice] = useState(current);
  const selected = payers.find((p) => p.id === choice);
  const F = (label: string, name: string, value: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={value} className="input" {...extra} /></div>
  );
  return (
    <div className="rounded-lg border border-line p-4">
      <label className="label" htmlFor="payerId">Pagador</label>
      <select id="payerId" name="payerId" className="input sm:max-w-md" value={choice} onChange={(e) => setChoice(e.target.value)}>
        <option value="">O próprio aluno</option>
        {payers.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.whatsapp}</option>)}
        <option value="new">+ Criar novo pagador</option>
      </select>
      {choice !== "" && (
        // a chave remonta os campos ao trocar de pagador
        <div key={choice} className="mt-3 grid gap-4 sm:grid-cols-3">
          {F("Nome do pagador *", "payerName", selected?.name ?? "", { required: true })}
          {F("WhatsApp do pagador *", "payerWhatsapp", selected?.whatsapp ?? "", { required: true, inputMode: "tel", placeholder: "(92) 90000-0000" })}
          {F("E-mail do pagador", "payerEmail", selected?.email ?? "", { type: "email" })}
        </div>
      )}
      <p className="hint">{choice === "" ? "As cobranças vão para o WhatsApp do aluno." : choice === "new" ? "O e-mail é o que dá acesso à área do responsável." : "Alterar estes campos vale para todos os dependentes deste pagador."}</p>
    </div>
  );
}
