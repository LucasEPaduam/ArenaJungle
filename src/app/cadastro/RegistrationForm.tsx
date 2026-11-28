"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CHANNELS, EXPERIENCES, GOALS, type Plan } from "@/lib/types";
import { submitRegistration, type RegState } from "./actions";

const Field = ({ label, name, hint, ...p }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <div>
    <label className="label" htmlFor={name}>{label}{p.required && " *"}</label>
    <input id={name} name={name} className="input" {...p} />
    {hint && <p className="hint">{hint}</p>}
  </div>
);

export function RegistrationForm({ plans, preselect }: { plans: Plan[]; preselect?: string }) {
  const [state, action, pending] = useActionState<RegState, FormData>(submitRegistration, {});
  const [minor, setMinor] = useState<"sim" | "nao" | "">((state.values?.isMinor as "sim" | "nao") ?? "");
  const [goal, setGoal] = useState(state.values?.goal ?? "");
  const v = state.values ?? {};

  if (state.ok)
    return (
      <div className="card p-8 text-center">
        <p className="font-stencil text-5xl text-brand">Show!</p>
        <h2 className="h-display mt-2 text-3xl">{state.duplicate ? "Já temos um cadastro com este WhatsApp" : "Ficha recebida"}</h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          {state.duplicate
            ? "Para evitar duplicidade, não criamos um novo cadastro. Fale com a recepção da Arena se precisar atualizar seus dados."
            : "Nossa equipe vai confirmar sua matrícula e a data de entrada. Enviamos um e-mail de confirmação."}
        </p>
        <Link href="/" className="btn btn-primary mt-6">Voltar ao site</Link>
      </div>
    );

  const adultPlans = plans.filter((p) => p.id !== "KIDS");
  const kids = plans.find((p) => p.id === "KIDS");
  const defaultPlan = v.planId ?? (adultPlans.some((p) => p.id === preselect) ? preselect : "");

  return (
    <form action={action} className="space-y-6" noValidate={false}>
      {state.errors && (
        <div role="alert" className="rounded-lg border border-[var(--overdue)] bg-[color-mix(in_srgb,var(--overdue)_10%,transparent)] p-4 text-sm">
          <p className="font-bold text-[var(--overdue)]">Confira os campos abaixo:</p>
          <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}
      {/* anti-robô */}
      <div className="absolute -left-[9999px]" aria-hidden><label>Site<input name="website" tabIndex={-1} autoComplete="off" /></label></div>

      <fieldset className="card [&>legend+*]:clear-both space-y-4 p-6">
        <legend className="h-display float-left mb-4 w-full text-2xl">1 · Seus dados</legend>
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
          <Field label="Instagram (opcional)" name="instagram" defaultValue={v.instagram} placeholder="@usuario" />
          <Field label="TikTok (opcional)" name="tiktok" defaultValue={v.tiktok} placeholder="@usuario" />
        </div>
      </fieldset>

      <fieldset className="card [&>legend+*]:clear-both space-y-4 p-6">
        <legend className="h-display float-left mb-4 w-full text-2xl">2 · Emergência e treino</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contato de emergência (nome)" name="emergencyName" required defaultValue={v.emergencyName} />
          <Field label="Contato de emergência (telefone)" name="emergencyPhone" required defaultValue={v.emergencyPhone} inputMode="tel" />
          <div>
            <label className="label" htmlFor="goal">Objetivo principal *</label>
            <select id="goal" name="goal" className="input" required value={goal} onChange={(e) => setGoal(e.target.value)}>
              <option value="" disabled>Selecione</option>
              {GOALS.map((g) => <option key={g}>{g}</option>)}
            </select>
            {goal === "Outro" && <input name="goalOther" className="input mt-2" placeholder="Qual?" defaultValue={v.goalOther} />}
          </div>
          <div>
            <label className="label" htmlFor="experience">Experiência com exercícios *</label>
            <select id="experience" name="experience" className="input" required defaultValue={v.experience ?? ""}>
              <option value="" disabled>Selecione</option>
              {EXPERIENCES.map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="health">Lesões, condições de saúde e medicamentos *</label>
          <textarea id="health" name="health" required rows={3} className="input" defaultValue={v.health} placeholder='Escreva "Nenhuma" se não houver' />
          <p className="hint">Dado sensível (LGPD): usado só para o seu treino e visível apenas à equipe da Arena.</p>
        </div>
        <div>
          <p className="label">O aluno tem menos de 18 anos? *</p>
          <div className="flex gap-6 text-sm">
            {(["nao", "sim"] as const).map((o) => (
              <label key={o} className="flex items-center gap-2">
                <input type="radio" name="isMinor" value={o} required checked={minor === o} onChange={() => setMinor(o)} /> {o === "sim" ? "Sim" : "Não"}
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      {minor === "sim" && (
        <fieldset className="card [&>legend+*]:clear-both space-y-4 p-6">
          <legend className="h-display float-left mb-4 w-full text-2xl">3 · Responsável e plano Kids</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome do responsável" name="guardianName" required defaultValue={v.guardianName} />
            <Field label="CPF do responsável" name="guardianCpf" required defaultValue={v.guardianCpf} inputMode="numeric" />
            <Field label="Parentesco" name="guardianRelation" required defaultValue={v.guardianRelation} placeholder="Mãe, pai, tutor…" />
            <Field label="WhatsApp do responsável" name="guardianPhone" required defaultValue={v.guardianPhone} inputMode="tel" />
          </div>
          <div className="rounded-lg bg-surface-2 p-4 text-sm">
            <p className="font-bold">{kids?.id ?? "KIDS"} — {kids?.frequency}</p>
            <p className="text-muted">{kids?.description} O plano será definido automaticamente.</p>
          </div>
        </fieldset>
      )}

      {minor === "nao" && (
        <fieldset className="card [&>legend+*]:clear-both space-y-3 p-6">
          <legend className="h-display float-left mb-4 w-full text-2xl">3 · Escolha do plano</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {adultPlans.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-4 has-[:checked]:border-brand has-[:checked]:bg-surface-2">
                <input type="radio" name="planId" value={p.id} required defaultChecked={defaultPlan === p.id} className="mt-1" />
                <span><span className="h-display block text-xl">{p.id}</span><span className="text-sm text-muted">{p.frequency}. {p.description}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="card [&>legend+*]:clear-both space-y-4 p-6">
        <legend className="h-display float-left mb-4 w-full text-2xl">4 · Termos</legend>
        <div>
          <label className="label" htmlFor="notes">Observações (opcional)</label>
          <textarea id="notes" name="notes" rows={2} className="input" defaultValue={v.notes} />
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="acceptTruth" required className="mt-1" />
          <span>Declaro que as informações são verdadeiras e assumo a responsabilidade pela minha participação nos treinos. * <em className="text-muted">(texto modelo, sujeito a revisão jurídica)</em></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="acceptPrivacy" required className="mt-1" />
          <span>Li e aceito o tratamento dos meus dados pessoais, inclusive de saúde, conforme a <Link href="/privacidade" target="_blank" className="font-semibold text-link underline">política de privacidade (LGPD)</Link>. *</span>
        </label>
        <div className="text-sm">
          <p className="label">Uso de imagem (opcional — recusar não afeta a matrícula)</p>
          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2"><input type="radio" name="imageConsent" value="autorizo" defaultChecked={v.imageConsent === "autorizo"} /> Autorizo</label>
            <label className="flex items-center gap-2"><input type="radio" name="imageConsent" value="nao" defaultChecked={v.imageConsent === "nao"} /> Não autorizo</label>
          </div>
        </div>
      </fieldset>

      <button disabled={pending || !minor} className="btn btn-primary w-full py-3 text-base sm:w-auto">{pending ? "Enviando…" : "Enviar ficha"}</button>
      {!minor && <p className="hint">Responda se o aluno tem menos de 18 anos para continuar.</p>}
    </form>
  );
}
