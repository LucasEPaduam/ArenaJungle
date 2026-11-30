"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SEMESTRAL_NOTICE } from "@/config/site";
import { MAX_DEPENDENTS } from "@/lib/registration";
import { CHANNELS, EXPERIENCES, GOALS, KIDS_PLAN, type Plan } from "@/lib/types";
import { submitRegistration, type RegState } from "./actions";

const Field = ({ label, name, hint, ...p }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div>
    <label className="label" htmlFor={name}>{label}{p.required && " *"}</label>
    <input id={name} name={name} className="input" {...p} />
    {hint && <p className="hint">{hint}</p>}
  </div>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <fieldset className="card [&>legend+*]:clear-both space-y-4 p-6">
    <legend className="h-display float-left mb-4 w-full text-2xl">{title}</legend>
    {children}
  </fieldset>
);

const Health = ({ name, value }: { name: string; value?: string }) => (
  <div>
    <label className="label" htmlFor={name}>Lesões, condições de saúde e medicamentos *</label>
    <textarea id={name} name={name} required rows={3} className="input" defaultValue={value} placeholder='Escreva "Nenhuma" se não houver' />
    <p className="hint">Dado sensível (LGPD): usado só para o treino e visível apenas à equipe da Arena.</p>
  </div>
);

/** Escolha do plano; plano com fidelidade mostra o aviso e exige "Li e estou ciente". */
function PlanPicker({ prefix, plans, value, onChange, acked }: { prefix: string; plans: Plan[]; value: string; onChange: (id: string) => void; acked: boolean }) {
  const chosen = plans.find((p) => p.id === value);
  return (
    <div className="space-y-3">
      <p className="label">Plano *</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {plans.map((p) => (
          <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-4 has-[:checked]:border-brand has-[:checked]:bg-surface-2">
            <input type="radio" name={`${prefix}planId`} value={p.id} required checked={value === p.id} onChange={() => onChange(p.id)} className="mt-1" />
            <span><span className="h-display block text-xl">{p.id}</span><span className="text-sm text-muted">{p.frequency}. {p.description}</span></span>
          </label>
        ))}
      </div>
      {(chosen?.loyaltyMonths ?? 0) > 0 && (
        <div className="rounded-lg border border-brand bg-surface-2 p-4 text-sm">
          <p className="font-bold">Aviso sobre o plano semestral</p>
          <p className="mt-1 text-muted">{SEMESTRAL_NOTICE}</p>
          <label className="mt-3 flex items-center gap-3 font-semibold">
            <input type="checkbox" name={`${prefix}loyaltyAck`} required defaultChecked={acked} /> Li e estou ciente *
          </label>
        </div>
      )}
    </div>
  );
}

export function RegistrationForm({ plans, preselect }: { plans: Plan[]; preselect?: string }) {
  const [state, action, pending] = useActionState<RegState, FormData>(submitRegistration, {});
  const v = state.values ?? {};
  const adultPlans = plans.filter((p) => p.id !== KIDS_PLAN);
  const dependentPlans = [...plans.filter((p) => p.id === KIDS_PLAN), ...adultPlans];

  const [trains, setTrains] = useState("");
  const [wantsDependents, setWantsDependents] = useState("");
  const [dependents, setDependents] = useState([1]);
  const [goal, setGoal] = useState("");
  const [chosen, setChosen] = useState<Record<string, string>>({ "": adultPlans.some((p) => p.id === preselect) ? preselect! : "" });
  const choose = (prefix: string) => (id: string) => setChosen((c) => ({ ...c, [prefix]: id }));

  if (state.ok)
    return (
      <div className="card p-8 text-center">
        <p className="font-stencil text-5xl text-brand">Show!</p>
        <h2 className="h-display mt-2 text-3xl">{state.duplicate ? "Já temos esse cadastro" : "Cadastro recebido"}</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          {state.duplicate
            ? "Já existe cadastro com este nome e WhatsApp, então não criamos outro. Fale com a recepção da Arena se precisar atualizar os dados."
            : "Nossa equipe falará com você pelo WhatsApp para finalizar a matrícula e combinar o primeiro treino."}
        </p>
        <Link href="/" className="btn btn-primary mt-6">Voltar ao site</Link>
      </div>
    );

  const showSelf = trains === "eu";
  const showDependents = trains === "dependentes" || (showSelf && wantsDependents === "sim");
  // "Seus dados" é a etapa 1; as seguintes dependem do que aparece
  const dependentsStep = showSelf ? 3 : 2;
  const termsStep = 2 + Number(showSelf) + Number(showDependents);

  return (
    // a chave remonta o formulário após cada envio, repondo o que foi digitado
    <form key={state.attempt ?? 0} action={action} className="space-y-6">
      {state.errors && (
        <div role="alert" className="rounded-lg border border-[var(--overdue)] bg-[color-mix(in_srgb,var(--overdue)_10%,transparent)] p-4 text-sm">
          <p className="font-bold text-[var(--overdue)]">Confira os campos abaixo:</p>
          <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {/* anti-robô */}
      <div className="absolute -left-[9999px]" aria-hidden><label>Site<input name="website" tabIndex={-1} autoComplete="off" /></label></div>

      <Section title="1 · Seus dados">
        <p className="text-sm text-muted">Dados de quem está preenchendo. As cobranças e avisos vão para este WhatsApp.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome completo" name="name" required defaultValue={v.name} autoComplete="name" />
          <Field label="Data de nascimento" name="birthDate" type="date" required defaultValue={v.birthDate} />
          <Field label="CPF" name="cpf" required defaultValue={v.cpf} inputMode="numeric" placeholder="000.000.000-00" />
          <Field label="WhatsApp" name="whatsapp" required defaultValue={v.whatsapp} inputMode="tel" placeholder="(92) 90000-0000" autoComplete="tel" />
          <Field label="E-mail" name="email" type="email" required defaultValue={v.email} autoComplete="email" />
          <div>
            <label className="label" htmlFor="channel">Como conheceu a Arena? *</label>
            <select id="channel" name="channel" className="input" required defaultValue={v.channel ?? ""}>
              <option value="" disabled>Selecione</option>
              {CHANNELS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <Field label="Endereço completo" name="address" required defaultValue={v.address} placeholder="Rua, número, bairro, cidade" autoComplete="street-address" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contato de emergência (nome)" name="emergencyName" required defaultValue={v.emergencyName} hint="Vale para todos os alunos desta ficha." />
          <Field label="Contato de emergência (telefone)" name="emergencyPhone" required defaultValue={v.emergencyPhone} inputMode="tel" />
        </div>
        <div>
          <p className="label">Quem vai treinar? *</p>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {([["eu", "Eu mesmo(a)"], ["dependentes", "Somente dependente(s)"]] as const).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="trains" value={value} required checked={trains === value} onChange={() => setTrains(value)} /> {label}
              </label>
            ))}
          </div>
        </div>
      </Section>

      {showSelf && (
        <Section title="2 · Seu treino e plano">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="goal">Objetivo principal *</label>
              <select id="goal" name="goal" className="input" required value={goal} onChange={(e) => setGoal(e.target.value)}>
                <option value="" disabled>Selecione</option>
                {GOALS.map((g) => <option key={g}>{g}</option>)}
              </select>
              {goal === "Outro" && <input name="goalOther" className="input mt-2" placeholder="Qual?" aria-label="Qual objetivo?" defaultValue={v.goalOther} />}
            </div>
            <div>
              <label className="label" htmlFor="experience">Experiência com exercícios *</label>
              <select id="experience" name="experience" className="input" required defaultValue={v.experience ?? ""}>
                <option value="" disabled>Selecione</option>
                {EXPERIENCES.map((g) => <option key={g}>{g}</option>)}
              </select>
            </div>
          </div>
          <Health name="health" value={v.health} />
          <PlanPicker prefix="" plans={adultPlans} value={chosen[""] ?? ""} onChange={choose("")} acked={v.loyaltyAck === "on"} />
          <div>
            <p className="label">Quer cadastrar dependente(s) também? *</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {([["sim", "Sim"], ["nao", "Não, só eu"]] as const).map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input type="radio" name="wantsDependents" value={value} required checked={wantsDependents === value} onChange={() => setWantsDependents(value)} /> {label}
                </label>
              ))}
            </div>
          </div>
        </Section>
      )}

      {showDependents && (
        <Section title={`${dependentsStep} · Dependentes`}>
          <p className="text-sm text-muted">Pessoas que vão treinar e que você vai pagar, até {MAX_DEPENDENTS}. Menores de 18 anos entram automaticamente no plano Kids.</p>
          {dependents.map((k, i) => {
            const prefix = `dep${k}_`;
            return (
              <div key={k} className="space-y-4 rounded-lg border border-line p-4">
                <input type="hidden" name="dep" value={k} />
                <div className="flex items-center justify-between gap-3">
                  <p className="h-display text-xl">Dependente {i + 1}</p>
                  {dependents.length > 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDependents((d) => d.filter((x) => x !== k))}>Remover</button>}
                </div>
                <Field label="Nome completo" name={`${prefix}name`} required defaultValue={v[`${prefix}name`]} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Data de nascimento" name={`${prefix}birthDate`} type="date" required defaultValue={v[`${prefix}birthDate`]} />
                  <Field label="CPF" name={`${prefix}cpf`} required defaultValue={v[`${prefix}cpf`]} inputMode="numeric" placeholder="000.000.000-00" />
                </div>
                <Health name={`${prefix}health`} value={v[`${prefix}health`]} />
                <PlanPicker prefix={prefix} plans={dependentPlans} value={chosen[prefix] ?? ""} onChange={choose(prefix)} acked={v[`${prefix}loyaltyAck`] === "on"} />
              </div>
            );
          })}
          {dependents.length < MAX_DEPENDENTS && (
            <button type="button" className="btn btn-ghost" onClick={() => setDependents((d) => [...d, Math.max(...d) + 1])}>+ Adicionar dependente</button>
          )}
        </Section>
      )}

      <Section title={`${termsStep} · Termos`}>
        <div>
          <label className="label" htmlFor="notes">Observações (opcional)</label>
          <textarea id="notes" name="notes" rows={2} className="input" defaultValue={v.notes} />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="acceptTruth" required defaultChecked={v.acceptTruth === "on"} className="mt-1" />
          <span>Declaro que as informações, minhas e dos dependentes, são verdadeiras e assumo a responsabilidade pela participação nos treinos. * <em className="text-muted">(texto modelo, sujeito a revisão jurídica)</em></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="acceptPrivacy" required defaultChecked={v.acceptPrivacy === "on"} className="mt-1" />
          <span>Li e aceito o tratamento dos meus dados pessoais e dos dependentes, inclusive de saúde, conforme a <Link href="/privacidade" target="_blank" className="font-semibold text-link underline">política de privacidade (LGPD)</Link>. *</span>
        </label>
        <div className="text-sm">
          <p className="label">Uso de imagem (opcional: recusar não afeta a matrícula)</p>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2"><input type="radio" name="imageConsent" value="autorizo" defaultChecked={v.imageConsent === "autorizo"} /> Autorizo</label>
            <label className="flex items-center gap-2"><input type="radio" name="imageConsent" value="nao" defaultChecked={v.imageConsent === "nao"} /> Não autorizo</label>
          </div>
          <p className="hint">Vale para todos os alunos desta ficha.</p>
        </div>
      </Section>

      <button disabled={pending || !trains} className="btn btn-primary w-full py-3 text-base sm:w-auto">{pending ? "Enviando…" : "Enviar cadastro"}</button>
      {!trains && <p className="hint">Responda quem vai treinar para continuar.</p>}
    </form>
  );
}
