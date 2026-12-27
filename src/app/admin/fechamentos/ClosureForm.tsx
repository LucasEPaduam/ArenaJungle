"use client";
import { useState } from "react";
import { CLOSURE_MESSAGE_MAX, CLOSURE_PRESETS } from "@/config/booking";

interface Props {
  today: string;
  times: string[];
  initial: { de: string; ate: string; modo: string; aulas: string[]; msg: string };
}

/** Escolha do que fechar. Envia por GET: a página mostra os afetados antes de qualquer gravação. */
export function ClosureForm({ today, times, initial }: Props) {
  const [from, setFrom] = useState(initial.de);
  const [mode, setMode] = useState(initial.modo === "aulas" ? "aulas" : "dia");
  const [message, setMessage] = useState(initial.msg);

  return (
    <form method="get" action="/admin/fechamentos" className="card space-y-4 p-4">
      <h2 className="h-display text-2xl">Novo fechamento</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="de">De</label>
          <input id="de" name="de" type="date" required min={today} value={from} onChange={(e) => setFrom(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label" htmlFor="ate">Até (vazio = um dia só)</label>
          <input id="ate" name="ate" type="date" min={from || today} defaultValue={initial.ate} className="input" />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-5 text-sm">
        {[["dia", "Dia inteiro"], ["aulas", "Só algumas aulas"]].map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-2">
            <input type="radio" name="modo" value={value} checked={mode === value} onChange={() => setMode(value)} /> {label}
          </label>
        ))}
      </div>
      {mode === "aulas" && (
        <div className="grid grid-cols-3 gap-x-3 text-sm sm:grid-cols-5">
          {times.map((t) => (
            <label key={t} className="flex min-h-11 items-center gap-2">
              <input type="checkbox" name="aula" value={t} defaultChecked={initial.aulas.includes(t)} /> {t}
            </label>
          ))}
        </div>
      )}

      <div>
        <label className="label" htmlFor="msg">Mensagem para os alunos</label>
        <div className="mb-2 flex flex-wrap gap-2">
          {CLOSURE_PRESETS.map((p) => (
            <button key={p.label} type="button" className="btn btn-ghost btn-sm max-md:min-h-11" onClick={() => setMessage(p.text)}>{p.label}</button>
          ))}
        </div>
        <textarea id="msg" name="msg" rows={3} required maxLength={CLOSURE_MESSAGE_MAX} value={message} onChange={(e) => setMessage(e.target.value)} className="input" />
        <p className="hint">{message.length} de {CLOSURE_MESSAGE_MAX} caracteres.</p>
      </div>

      <button className="btn btn-olive max-md:min-h-11">Ver quem será afetado</button>
    </form>
  );
}
