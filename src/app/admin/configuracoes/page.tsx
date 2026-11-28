import { savePlansAction, saveSettingsAction } from "../actions";
import { Flash, PageTitle } from "@/components/ui";
import { MESSAGE_LABEL, MESSAGE_KEY, type MessageType } from "@/lib/rules";
import { loadBase } from "@/lib/services";

export const metadata = { title: "Configurações" };

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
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
        <p className="hint mb-4">Nos semestrais, o valor é por mês; o valor cobrado é mensal × ciclo.</p>
        <div className="overflow-x-auto">
          <table className="tbl min-w-[760px]">
            <thead><tr><th>Plano</th><th>Frequência</th><th>Ciclo (meses)</th><th>Valor mensal (R$)</th><th>Descrição</th></tr></thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id}>
                  <td className="font-bold">{p.id}</td>
                  <td><input name={`freq_${p.id}`} defaultValue={p.frequency} className="input" aria-label={`Frequência ${p.id}`} /></td>
                  <td><input name={`cycle_${p.id}`} type="number" min="1" defaultValue={p.cycleMonths} className="input w-24" aria-label={`Ciclo ${p.id}`} /></td>
                  <td><input name={`value_${p.id}`} type="number" min="0" step="0.01" defaultValue={p.monthlyValue} className="input w-32" aria-label={`Valor ${p.id}`} /></td>
                  <td><input name={`desc_${p.id}`} defaultValue={p.description} className="input" aria-label={`Descrição ${p.id}`} /></td>
                </tr>
              ))}
              <tr>
                <td><input name="new_id" placeholder="NOVO PLANO" className="input" aria-label="Nome do novo plano" /></td>
                <td><input name="new_freq" className="input" aria-label="Frequência do novo plano" /></td>
                <td><input name="new_cycle" type="number" min="1" defaultValue={1} className="input w-24" aria-label="Ciclo do novo plano" /></td>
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
          <p className="hint">Variáveis: {"{NOME} {VALOR} {VENC} {DIAS} {PIX} {QR}"}</p>
          <div className="mt-4 space-y-4">
            {([1, 2, 3, 4, 5] as MessageType[]).map((t) => (
              <div key={t}>
                <label className="label" htmlFor={`msg_${MESSAGE_KEY[t]}`}>{MESSAGE_LABEL[t]}</label>
                <textarea id={`msg_${MESSAGE_KEY[t]}`} name={`msg_${MESSAGE_KEY[t]}`} rows={2} defaultValue={s.messages[MESSAGE_KEY[t]]} className="input" />
              </div>
            ))}
          </div>
        </div>
        <button className="btn btn-primary">Salvar parâmetros e mensagens</button>
      </form>
    </>
  );
}
