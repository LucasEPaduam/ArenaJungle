import { savePlansAction, saveSettingsAction } from "../actions";
import { Flash, PageTitle } from "@/components/ui";
import { CLASS_CAPACITY } from "@/config/booking";
import { MAX_FEE_RATE, MESSAGE_LABEL, MESSAGE_KEY, type MessageType } from "@/lib/rules";
import { PAYMENT_METHODS } from "@/lib/types";
import { loadBase } from "@/lib/services";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Configurações" };

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const { plans, settings: s } = await loadBase();
  const N = (label: string, name: string, value: number, step = "1") => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} type="number" min="0" step={step} defaultValue={value} className="input" /></div>
  );
  return (
    <>
      <PageTitle title="Configurações" sub="Planos, valores, prazos e mensagens. Mudou aqui, atualiza tudo sozinho." />
      <Flash ok={sp.ok} erro={sp.erro} />

      <form action={savePlansAction} className="card p-6">
        <h2 className="h-display text-2xl">Planos</h2>
        <p className="hint mb-4">Valor cobrado em cada ciclo = valor mensal × ciclo. Fidelidade maior que 0 leva o aviso do desconto às cobranças e exige ciência no cadastro.</p>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[880px]">
            <thead><tr><th>Plano</th><th>Frequência</th><th>Ciclo (meses)</th><th>Fidelidade (meses)</th><th>Valor mensal (R$)</th><th>Descrição</th></tr></thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="font-bold">{p.id}</td>
                  <td><input name={`freq_${p.id}`} defaultValue={p.frequency} className="input" aria-label={`Frequência ${p.id}`} /></td>
                  <td><input name={`cycle_${p.id}`} type="number" min="1" defaultValue={p.cycleMonths} className="input w-24" aria-label={`Ciclo ${p.id}`} /></td>
                  <td><input name={`loyalty_${p.id}`} type="number" min="0" defaultValue={p.loyaltyMonths} className="input w-24" aria-label={`Fidelidade ${p.id}`} /></td>
                  <td><input name={`value_${p.id}`} type="number" min="0" step="0.01" defaultValue={p.monthlyValue} className="input w-32" aria-label={`Valor ${p.id}`} /></td>
                  <td><input name={`desc_${p.id}`} defaultValue={p.description} className="input" aria-label={`Descrição ${p.id}`} /></td>
                </tr>
              ))}
              <tr>
                <td><input name="new_id" placeholder="NOVO PLANO" className="input" aria-label="Nome do novo plano" /></td>
                <td><input name="new_freq" className="input" aria-label="Frequência do novo plano" /></td>
                <td><input name="new_cycle" type="number" min="1" defaultValue={1} className="input w-24" aria-label="Ciclo do novo plano" /></td>
                <td><input name="new_loyalty" type="number" min="0" defaultValue={0} className="input w-24" aria-label="Fidelidade do novo plano" /></td>
                <td><input name="new_value" type="number" min="0" step="0.01" className="input w-32" aria-label="Valor do novo plano" /></td>
                <td><input name="new_desc" className="input" aria-label="Descrição do novo plano" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <button className="btn btn-primary mt-4">Salvar planos</button>
      </form>

      <form action={saveSettingsAction} className="card mt-6 space-y-6 p-6">
        <div>
          <h2 className="h-display text-2xl">Parâmetros</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {N("Taxa de matrícula (R$)", "enrollmentFee", s.enrollmentFee, "0.01")}
            {N("Lembrete antes do vencimento (dias)", "reminderDays", s.reminderDays)}
            {N('Mensagem "Regularize" após vencer (dias)', "regularizeAfterDays", s.regularizeAfterDays)}
            {N("Inativar após atraso maior que (dias)", "inactivateAfterDays", s.inactivateAfterDays)}
            {N("Pagamento antecipado aceito (dias)", "advanceToleranceDays", s.advanceToleranceDays)}
            <div>
              <label className="label" htmlFor="classCapacity">Vagas por aula</label>
              <input id="classCapacity" name="classCapacity" type="number" required min={CLASS_CAPACITY.min} max={CLASS_CAPACITY.max} step="1" defaultValue={s.classCapacity} className="input" />
              <p className="hint">Vale para todas as aulas. Quem já fez check-in continua na aula.</p>
            </div>
          </div>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" name="familyPayment" defaultChecked={s.familyPayment} className="mt-1" />
            <span><strong>Pagamento em família</strong><span className="block text-muted">Pagar um aluno aplica o mesmo pagamento aos demais do mesmo pagador que vencem junto.</span></span>
          </label>
        </div>
        <div>
          <h2 className="h-display text-2xl">Taxas da maquininha</h2>
          <p className="hint">Em %, de 0 a {MAX_FEE_RATE}, até 2 casas. Servem só para estimar o líquido em Entradas.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PAYMENT_METHODS.map((m) => (
              <div key={m}>
                <label className="label" htmlFor={`fee_${m}`}>{m} (%)</label>
                <input id={`fee_${m}`} name={`fee_${m}`} inputMode="decimal" required pattern="\d{1,2}([.,]\d{1,2})?" defaultValue={String(s.paymentFees[m]).replace(".", ",")} className="input" />
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="h-display text-2xl">Pix</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="pixKey">Chave Pix</label><input id="pixKey" name="pixKey" defaultValue={s.pixKey} className="input" /></div>
            <div><label className="label" htmlFor="pixQrUrl">Link da imagem do QR Code</label><input id="pixQrUrl" name="pixQrUrl" defaultValue={s.pixQrUrl} className="input" placeholder="https://…" /></div>
          </div>
        </div>
        <div>
          <h2 className="h-display text-2xl">Mensagens de cobrança</h2>
          <p className="hint">Variáveis: {"{NOME} {PLANO} {VALOR} {VENC} {DIAS} {PIX} {QR} {SEMESTRAL}"} e {"{QUEM}"} (só na reativação). {"{VALOR}"} é só o número: escreva "R$" no texto.</p>
          <div className="mt-4 space-y-4">
            {([1, 2, 3, 4, 5] as MessageType[]).map((t) => (
              <div key={t}>
                <label className="label" htmlFor={`msg_${MESSAGE_KEY[t]}`}>{MESSAGE_LABEL[t]}</label>
                <textarea id={`msg_${MESSAGE_KEY[t]}`} name={`msg_${MESSAGE_KEY[t]}`} rows={4} defaultValue={s.messages[MESSAGE_KEY[t]]} className="input" />
              </div>
            ))}
            <div>
              <label className="label" htmlFor="msg_semestral">6 · Aviso semestral</label>
              <textarea id="msg_semestral" name="msg_semestral" rows={3} defaultValue={s.messages.semestral} className="input" />
              <p className="hint">Entra no lugar de {"{SEMESTRAL}"} quando alguém do grupo cobrado tem plano com fidelidade.</p>
            </div>
          </div>
        </div>
        <button className="btn btn-primary">Salvar parâmetros e mensagens</button>
      </form>
    </>
  );
}
