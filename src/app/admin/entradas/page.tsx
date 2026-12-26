import Link from "next/link";
import { deletePaymentAction, editPaymentAction } from "../actions";
import { PaymentForm } from "@/components/PaymentForm";
import { Flash, PageTitle, Stat } from "@/components/ui";
import { formatBR, monthKey } from "@/lib/dates";
import { loadAdminData } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { PAYMENT_METHODS } from "@/lib/types";
import { brl } from "@/lib/validators";

export const metadata = { title: "Entradas" };

export default async function Entradas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const { students, payments, today } = await loadAdminData();
  const names = new Map(students.map((s) => [s.id, s.name]));
  const cur = monthKey(today);
  const mes = payments.filter((p) => monthKey(p.date) === cur);
  const ano = payments.filter((p) => p.date.slice(0, 4) === today.slice(0, 4));
  const list = [...payments].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 300);

  return (
    <>
      <PageTitle title="Entradas" sub="Histórico de pagamentos. Alimenta os relatórios automaticamente." />
      <Flash ok={sp.ok} erro={sp.erro} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Recebido no mês" value={brl(mes.reduce((s, p) => s + p.total, 0))} />
        <Stat label="Pagamentos no mês" value={mes.length} />
        <Stat label="Recebido no ano" value={brl(ano.reduce((s, p) => s + p.total, 0))} />
      </div>
      <section className="card mt-6 p-6">
        <h2 className="h-display mb-3 text-2xl">Registrar pagamento</h2>
        <PaymentForm today={today} students={students} returnTo="/admin/entradas" />
      </section>
      <div className="card mt-6 overflow-x-auto">
        <table className="tbl min-w-[860px]">
          <thead><tr><th>Data</th><th>Aluno</th><th>Forma</th><th>Plano</th><th className="text-right">Valor</th><th className="text-right">Matrícula</th><th className="text-right">Total</th><th>Mês</th><th /></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td>{formatBR(p.date)}</td>
                <td><Link href={`/admin/alunos/${p.studentId}`} className="font-semibold hover:underline">{names.get(p.studentId) ?? "—"}</Link></td>
                <td>{p.method}</td><td>{p.planId}</td>
                <td className="text-right">{brl(p.planValue)}</td><td className="text-right">{p.enrollmentFee ? brl(p.enrollmentFee) : "—"}</td>
                <td className="text-right font-semibold">{brl(p.total)}</td><td>{p.month}</td>
                <td className="text-right">
                  <details className="relative">
                    <summary className="btn btn-ghost btn-sm cursor-pointer list-none">Editar</summary>
                    <div className="absolute right-0 z-10 mt-2 w-72 space-y-2 rounded-lg border border-line bg-surface p-3 text-left shadow-xl">
                      <form action={editPaymentAction} className="space-y-2">
                        <input type="hidden" name="id" value={p.id} /><input type="hidden" name="studentId" value={p.studentId} /><input type="hidden" name="returnTo" value="/admin/entradas" />
                        <input name="date" className="input" defaultValue={formatBR(p.date)} aria-label="Data" />
                        <select name="method" className="input" defaultValue={p.method} aria-label="Forma">{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
                        <button className="btn btn-primary btn-sm w-full">Salvar</button>
                      </form>
                      <form action={deletePaymentAction}>
                        <input type="hidden" name="id" value={p.id} /><input type="hidden" name="studentId" value={p.studentId} /><input type="hidden" name="returnTo" value="/admin/entradas" />
                        <button className="btn btn-danger btn-sm w-full">Desfazer pagamento</button>
                      </form>
                    </div>
                  </details>
                </td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={9} className="py-10 text-center text-muted">Sem pagamentos.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
