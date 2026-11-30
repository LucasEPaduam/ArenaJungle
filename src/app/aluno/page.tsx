import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { MemberTabs } from "@/components/MemberTabs";
import { Flash, PageTitle, StatusBadge } from "@/components/ui";
import { formatBR } from "@/lib/dates";
import { billingGroups, buildRows, firstName, toPayerMap } from "@/lib/rules";
import { loadBase } from "@/lib/services";
import { requireStudent, resolveStudentId } from "@/lib/session";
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

export default async function MeuPlano({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; aluno?: string }> }) {
  const sp = await searchParams;
  const me = await requireStudent();
  const { r, plans, settings, today } = await loadBase();
  const [students, payers] = await Promise.all([r.listStudents(), r.listPayers()]);
  const payerMap = toPayerMap(payers);
  // só a própria família entra nos cálculos desta página
  const family = buildRows(students.filter((x) => me.familyIds.includes(x.id)), [], plans, settings, today)
    .sort((a, b) => me.familyIds.indexOf(a.student.id) - me.familyIds.indexOf(b.student.id));
  const selected = resolveStudentId(me, sp.aluno);
  const { student: s, d } = family.find((x) => x.student.id === selected)!;
  const showFamily = family.length > 1 || me.isPayer;
  const dueNow = billingGroups(family, payerMap, settings).reduce((sum, g) => sum + g.total, 0);
  const payer = s.payerId ? payerMap.get(s.payerId) : undefined;
  const st = friendly(d.statusKind, d.daysLeft);
  const changes = await r.listPlanChanges(s.id);
  const pending = changes.find((c) => c.status === "PENDENTE");

  const subject = s.payerId && me.isPayer ? `O plano de ${firstName(s.name)}` : "Seu plano";
  let notice: string | null = null;
  if (d.daysLeft !== null) {
    if (d.daysLeft < 0) notice = `${subject} venceu há ${-d.daysLeft} ${-d.daysLeft === 1 ? "dia" : "dias"}. Regularize para continuar evoluindo.`;
    else if (d.daysLeft === 0) notice = `${subject} vence hoje.`;
    else if (d.daysLeft <= settings.reminderDays) notice = `${subject} vence em ${d.daysLeft} ${d.daysLeft === 1 ? "dia" : "dias"} (${formatBR(d.due)}).`;
  }

  return (
    <>
      <PageTitle title={`Olá, ${firstName(me.name)}!`} sub="Acompanhe o plano e os pagamentos." />
      <Flash ok={sp.ok} erro={sp.erro} />
      {showFamily && (
        <section className="card mb-5 overflow-x-auto">
          <div className="flex flex-wrap items-end justify-between gap-3 p-6 pb-2">
            <h2 className="h-display text-3xl">Minha família</h2>
            <p className="text-right"><span className="label">A pagar agora</span><span className="h-display text-3xl">{brl(dueNow)}</span></p>
          </div>
          <table className="tbl min-w-[560px]">
            <thead><tr><th>Aluno</th><th>Plano</th><th>Vencimento</th><th>Situação</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {family.map((m) => {
                const f = friendly(m.d.statusKind, m.d.daysLeft);
                return (
                  <tr key={m.student.id} className={m.student.id === s.id ? "bg-surface-2" : ""}>
                    <td><Link href={`/aluno?aluno=${m.student.id}`} className="font-semibold hover:underline">{m.student.name}</Link></td>
                    <td>{m.student.planId}</td><td>{formatBR(m.d.due)}</td>
                    <td><StatusBadge kind={f.kind}>{f.text}</StatusBadge></td>
                    <td className="text-right font-semibold">{brl(m.d.value)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      <MemberTabs members={family.map((m) => m.student)} selected={s.id} path="/aluno" />
      {payer && <p className="mb-5 rounded-md bg-surface-2 px-4 py-2.5 text-sm">Pagamento feito por {payer.name}.</p>}
      {notice && <p role="status" className={`mb-5 rounded-md px-4 py-3 text-sm font-semibold ${st.kind === "overdue" ? "b-overdue" : "b-soon"}`}>{notice}</p>}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">{family.length > 1 ? `Plano de ${firstName(s.name)}` : "Meu plano"}</p>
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
              <input type="hidden" name="aluno" value={s.id} />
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
