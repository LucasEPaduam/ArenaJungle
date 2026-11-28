import { CopyButton } from "@/components/CopyButton";
import { Flash, PageTitle, StatusBadge } from "@/components/ui";
import { formatBR } from "@/lib/dates";
import { computeStudent } from "@/lib/rules";
import { loadBase } from "@/lib/services";
import { requireStudent } from "@/lib/session";
import { brl } from "@/lib/validators";
import { requestPlanChange } from "./actions";

/** O aluno nunca vê "INATIVO" nem observações internas: só o que é dele. */
function friendly(kind: string, daysLeft: number | null): { text: string; kind: "ok" | "soon" | "today" | "overdue" } {
  if (daysLeft === null) return { text: "Aguardando confirmação", kind: "soon" };
  if (daysLeft === 0) return { text: "Vence hoje", kind: "today" };
  if (daysLeft > 3) return { text: "Em dia", kind: "ok" };
  if (daysLeft > 0) return { text: "Vence em breve", kind: "soon" };
  return { text: "Plano vencido", kind: "overdue" };
}

export default async function MeuPlano({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const me = await requireStudent();
  const { r, plans, settings, today } = await loadBase();
  const s = (await r.getStudent(me.studentId))!;
  const d = computeStudent(s, plans.find((p) => p.id === s.planId), settings, today);
  const st = friendly(d.statusKind, d.daysLeft);
  const changes = await r.listPlanChanges(s.id);
  const pending = changes.find((c) => c.status === "PENDENTE");

  let notice: string | null = null;
  if (d.daysLeft !== null) {
    if (d.daysLeft < 0) notice = `Seu plano venceu há ${-d.daysLeft} ${-d.daysLeft === 1 ? "dia" : "dias"}. Regularize para continuar evoluindo.`;
    else if (d.daysLeft === 0) notice = "Seu plano vence hoje.";
    else if (d.daysLeft <= settings.reminderDays) notice = `Seu plano vence em ${d.daysLeft} ${d.daysLeft === 1 ? "dia" : "dias"} (${formatBR(d.due)}).`;
  }

  return (
    <>
      <PageTitle title={`Olá, ${s.name.split(" ")[0]}!`} sub="Acompanhe seu plano e pagamentos." />
      <Flash ok={sp.ok} erro={sp.erro} />
      {s.guardianName && <p className="mb-5 rounded-md bg-surface-2 px-4 py-2.5 text-sm">Aluno menor de idade: o acesso e o consentimento de imagem ficam com o responsável legal, {s.guardianName}.</p>}
      {notice && <p role="status" className={`mb-5 rounded-md px-4 py-3 text-sm font-semibold ${st.kind === "overdue" ? "b-overdue" : "b-soon"}`}>{notice}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Meu plano</p>
              <h2 className="h-display mt-1 text-4xl">{s.planId}</h2>
              <p className="text-sm text-muted">{d.plan?.frequency}</p>
            </div>
            <StatusBadge kind={st.kind}>{st.text}</StatusBadge>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div><dt className="label">Valor</dt><dd className="h-display text-2xl sm:text-3xl">{brl(d.value)}</dd>{d.plan && d.plan.cycleMonths > 1 && <dd className="hint">a cada {d.plan.cycleMonths} meses</dd>}</div>
            <div><dt className="label">Próximo vencimento</dt><dd className="h-display text-2xl sm:text-3xl">{formatBR(d.due)}</dd></div>
            <div><dt className="label">Dias restantes</dt><dd className="h-display text-2xl sm:text-3xl">{d.daysLeft === null ? "—" : d.daysLeft < 0 ? `${-d.daysLeft} em atraso` : d.daysLeft}</dd></div>
            <div><dt className="label">Último pagamento</dt><dd className="h-display text-2xl sm:text-3xl">{formatBR(s.lastPaymentDate)}</dd></div>
          </dl>
        </section>

        <section className="card p-6">
          <p className="eyebrow">Pagar</p>
          <h2 className="h-display mt-1 text-3xl">Pix e recepção</h2>
          {settings.pixKey ? (
            <div className="mt-4 space-y-3">
              <div>
                <p className="label">Chave Pix (copia e cola)</p>
                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-md bg-surface-2 px-3 py-2 text-sm">{settings.pixKey}</code>
                  <CopyButton text={settings.pixKey} />
                </div>
              </div>
              {settings.pixQrUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.pixQrUrl} alt="QR Code Pix" className="h-44 w-44 rounded-lg border border-line bg-white p-2" />
              )}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">A chave Pix será exibida aqui assim que a Arena a cadastrar.</p>
          )}
          <p className="mt-5 text-sm text-muted">Prefere dinheiro, crédito ou débito? Pague na recepção. A baixa do pagamento é feita pela equipe, então ele pode levar um tempo para aparecer aqui.</p>
        </section>

        <section className="card p-6 lg:col-span-2">
          <p className="eyebrow">Trocar de plano</p>
          {pending ? (
            <p className="mt-3 text-sm">Pedido em análise: <strong>{pending.requestedPlanId}</strong>. A equipe responderá em breve.</p>
          ) : (
            <form action={requestPlanChange} className="mt-3 grid gap-3 sm:grid-cols-[220px_1fr_auto] sm:items-end">
              <div>
                <label className="label" htmlFor="planId">Novo plano</label>
                <select id="planId" name="planId" className="input" required defaultValue="">
                  <option value="" disabled>Selecione</option>
                  {plans.filter((p) => p.id !== s.planId).map((p) => <option key={p.id}>{p.id}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="reason">Motivo (opcional)</label>
                <input id="reason" name="reason" className="input" placeholder="Ex.: voltei a treinar sem restrições" />
              </div>
              <button className="btn btn-olive">Pedir troca</button>
            </form>
          )}
          {changes.filter((c) => c.status !== "PENDENTE").slice(0, 3).map((c) => (
            <p key={c.id} className="mt-2 text-xs text-muted">{formatBR(c.createdAt)} · {c.requestedPlanId}: {c.status.toLowerCase()}</p>
          ))}
        </section>
      </div>
    </>
  );
}
