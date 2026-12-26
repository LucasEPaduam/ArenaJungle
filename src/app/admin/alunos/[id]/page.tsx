import Link from "next/link";
import { notFound } from "next/navigation";
import { confirmEnrollmentAction, deleteStudentAction, deletePaymentAction, saveStudentAction } from "../../actions";
import { PayerFields } from "@/components/PayerFields";
import { PaymentForm } from "@/components/PaymentForm";
import { Flash, PageTitle, StatusBadge } from "@/components/ui";
import { collector } from "@/lib/collect";
import { formatBR } from "@/lib/dates";
import { billingPhone, firstName, ownPayers } from "@/lib/rules";
import { loadAdminData } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { CHANNELS, PAYMENT_METHODS } from "@/lib/types";
import { brl } from "@/lib/validators";

export const metadata = { title: "Aluno" };

export default async function AlunoDetalhe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const { r, plans, settings, today, rows, students, payers, payersById } = await loadAdminData();
  const row = rows.find((x) => x.student.id === id);
  if (!row) notFound();
  const s = row.student;
  const [priv, pays] = await Promise.all([r.getPrivate(id), r.listPayments(id)]);
  const c = collector(rows, payersById, settings)(row);

  const payer = s.payerId ? payersById.get(s.payerId) : undefined;
  /** o pagador que também treina tem a própria ficha */
  const payerStudent = payer ? students.find((x) => ownPayers(x, [payer]).length > 0) : undefined;
  const own = ownPayers(s, payers);
  const dependents = students.filter((x) => own.some((p) => p.id === x.payerId));
  const here = `/admin/alunos/${id}`;

  const F = (label: string, name: string, value: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={value} className="input" {...extra} /></div>
  );

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin" className="text-link underline">← Clientes</Link></p>
      <PageTitle title={s.name} sub={`${billingPhone(s, payersById) || "sem WhatsApp"} · ${s.email || "sem e-mail"}`}
        actions={c?.kind === "send" && c.href ? <a href={c.href} target="_blank" rel="noreferrer" className="btn btn-olive">{c.label} no WhatsApp</a> : undefined} />
      <Flash ok={sp.ok} erro={sp.erro} />

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card p-4"><p className="label">Status</p><StatusBadge kind={row.d.statusKind}>{row.d.statusText}</StatusBadge></div>
        <div className="card p-4"><p className="label">Plano</p><p className="h-display text-2xl">{s.planId}</p><p className="hint">{brl(row.d.value)}</p></div>
        <div className="card p-4"><p className="label">Vencimento</p><p className="h-display text-2xl">{formatBR(row.d.due)}</p></div>
        <div className="card p-4"><p className="label">Situação</p><p className="h-display text-2xl">{row.d.situation}</p></div>
      </div>
      {payer && (
        <p className="mt-4 text-sm">Pago por {payerStudent ? <Link href={`/admin/alunos/${payerStudent.id}`} className="font-semibold text-link underline">{payer.name}</Link> : <strong>{payer.name}</strong>} · {payer.whatsapp}{payer.email && ` · ${payer.email}`}</p>
      )}
      {!!dependents.length && (
        <p className="mt-4 text-sm">Dependentes: {dependents.map((x, i) => <span key={x.id}>{i > 0 && ", "}<Link href={`/admin/alunos/${x.id}`} className="font-semibold text-link underline">{x.name}</Link></span>)}</p>
      )}
      {c?.kind === "joined" && <p className="mt-2 text-sm text-muted">Cobrança <Link href={`/admin/alunos/${c.leader.id}`} className="underline">↗ junto com {firstName(c.leader.name)}</Link></p>}
      {s.notes && <p className="mt-4 rounded-md bg-surface-2 px-4 py-3 text-sm"><strong>Observações:</strong> {s.notes}</p>}

      {!s.entryDate ? (
        <section className="card mt-5 border-brand p-6">
          <h2 className="h-display text-2xl">Confirmar matrícula</h2>
          <p className="mb-4 text-sm text-muted">Pré-cadastro vindo do formulário. Informe a data de entrada (âncora do vencimento) e, se já pagou, registre o primeiro pagamento.</p>
          <form action={confirmEnrollmentAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
            <input type="hidden" name="studentId" value={id} />
            <div><label className="label" htmlFor="entryDate">Data de entrada</label><input id="entryDate" name="entryDate" className="input" defaultValue={formatBR(today)} required /></div>
            <div><label className="label" htmlFor="m">Forma de pagamento</label><select id="m" name="method" className="input">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="payNow" defaultChecked /> Já pagou (inclui matrícula)</label>
            <button className="btn btn-primary">Confirmar</button>
          </form>
        </section>
      ) : (
        <section className="card mt-5 p-6">
          <h2 className="h-display text-2xl">Registrar pagamento</h2>
          <div className="mt-3"><PaymentForm today={today} studentId={id} returnTo={here} compact /></div>
          <p className="hint mt-2">Primeiro pagamento inclui a taxa de matrícula ({brl(settings.enrollmentFee)}). Data a menos de {settings.correctionWindowDays} dias do último registro corrige o anterior, sem duplicar.</p>
        </section>
      )}

      <section className="card mt-5 p-6">
        <h2 className="h-display text-2xl">Dados do aluno</h2>
        <form action={saveStudentAction} className="mt-4 space-y-4">
          <input type="hidden" name="id" value={id} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {F("Nome completo", "name", s.name, { required: true })}
            {F("WhatsApp do aluno", "whatsapp", s.whatsapp, { inputMode: "tel" })}
            {F("E-mail", "email", s.email, { type: "email" })}
            {F("Data de entrada", "entryDate", formatBR(s.entryDate) === "—" ? "" : formatBR(s.entryDate), { placeholder: "dd/mm/aaaa ou só o dia" })}
            <div><label className="label" htmlFor="planId">Plano</label><select id="planId" name="planId" className="input" defaultValue={s.planId}>{plans.map((p) => <option key={p.id}>{p.id}</option>)}</select></div>
            <div><label className="label" htmlFor="channel">Canal de venda</label><select id="channel" name="channel" className="input" defaultValue={s.channel}>{CHANNELS.map((p) => <option key={p}>{p}</option>)}</select></div>
            <div><label className="label" htmlFor="paymentMethod">Forma de pagamento</label><select id="paymentMethod" name="paymentMethod" className="input" defaultValue={s.paymentMethod ?? ""}><option value="">(em branco — usa Pix)</option>{PAYMENT_METHODS.map((p) => <option key={p}>{p}</option>)}</select></div>
          </div>
          <PayerFields key={s.payerId ?? "self"} payers={payers.filter((p) => !own.some((o) => o.id === p.id))} current={s.payerId ?? ""} />
          <div className="rounded-lg border border-line p-4">
            <p className="eyebrow mb-3">Dados sensíveis · acesso restrito à equipe</p>
            <div className="grid gap-4 sm:grid-cols-3">
              {F("CPF", "cpf", priv?.cpf ?? "")}
              {F("Nascimento (aaaa-mm-dd)", "birthDate", priv?.birthDate ?? "", { type: "date" })}
              {F("Endereço", "address", priv?.address ?? "")}
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="label">Saúde / lesões</dt><dd>{s.health || "—"}</dd></div>
              <div><dt className="label">Emergência</dt><dd>{s.emergencyName || "—"} {s.emergencyPhone}</dd></div>
              <div><dt className="label">Objetivo / experiência</dt><dd>{s.goal || "—"} · {s.experience || "—"}</dd></div>
              {s.loyaltyAckAt && <div><dt className="label">Ciência do semestral</dt><dd>{formatBR(s.loyaltyAckAt)}</dd></div>}
              <div><dt className="label">Uso de imagem</dt><dd>{s.imageConsent === true ? "AUTORIZA" : s.imageConsent === false ? "NÃO AUTORIZA" : "—"}</dd></div>
            </dl>
          </div>
          <div><label className="label" htmlFor="notes">Observações internas</label><textarea id="notes" name="notes" rows={2} className="input" defaultValue={s.notes} /></div>
          <button className="btn btn-primary">Salvar alterações</button>
        </form>
      </section>

      <section className="card mt-5 overflow-x-auto">
        <h2 className="h-display p-6 pb-2 text-2xl">Pagamentos</h2>
        <table className="tbl"><thead><tr><th>Data</th><th>Forma</th><th>Plano</th><th>Matrícula</th><th className="text-right">Total</th><th /></tr></thead>
          <tbody>
            {[...pays].reverse().map((p) => (
              <tr key={p.id}>
                <td>{formatBR(p.date)}</td><td>{p.method}</td><td>{p.planId} · {brl(p.planValue)}</td><td>{p.enrollmentFee ? brl(p.enrollmentFee) : "—"}</td><td className="text-right font-semibold">{brl(p.total)}</td>
                <td className="text-right">
                  <form action={deletePaymentAction}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="studentId" value={id} /><input type="hidden" name="returnTo" value={here} /><button className="btn btn-ghost btn-sm">Desfazer</button></form>
                </td>
              </tr>
            ))}
            {!pays.length && <tr><td colSpan={6} className="py-6 text-center text-muted">Sem pagamentos.</td></tr>}
          </tbody>
        </table>
      </section>

      <details className="card mt-5 p-6">
        <summary className="cursor-pointer font-bold text-[var(--overdue)]">Excluir dados do aluno (LGPD)</summary>
        <form action={deleteStudentAction} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={id} />
          <p className="text-sm text-muted">Remove definitivamente aluno, dados sensíveis, pagamentos, pedidos e registros do cadastro. Não dá para desfazer. Digite o nome completo para confirmar.</p>
          <input name="confirm" className="input max-w-md" placeholder={s.name} autoComplete="off" />
          <button className="btn btn-danger">Excluir definitivamente</button>
        </form>
      </details>
    </>
  );
}
