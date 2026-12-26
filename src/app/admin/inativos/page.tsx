import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { collector } from "@/lib/collect";
import { formatBR } from "@/lib/dates";
import { billingPhone, payerName } from "@/lib/rules";
import { loadAdminData } from "@/lib/services";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Inativos" };

export default async function Inativos() {
  await requireAdmin();
  const { rows, settings, payersById } = await loadAdminData();
  const collect = collector(rows, payersById, settings);
  const list = rows.filter((r) => r.d.situation === "INATIVO").sort((a, b) => (a.d.due ?? "").localeCompare(b.d.due ?? ""));
  return (
    <>
      <PageTitle title="Inativos" sub={`Alunos com mais de ${settings.inactivateAfterDays} dias de atraso. Um novo pagamento reativa automaticamente.`} />
      <div className="card overflow-x-auto">
        <table className="tbl min-w-[640px]">
          <thead><tr><th>Aluno</th><th>WhatsApp do pagador</th><th>Plano</th><th>Venceu em</th><th>Dias de atraso</th><th /></tr></thead>
          <tbody>
            {list.map((r) => {
              const c = collect(r);
              return (
                <tr key={r.student.id} className="row-inactive">
                  <td>
                    <Link href={`/admin/alunos/${r.student.id}`} className="font-semibold hover:underline">{r.student.name}</Link>
                    {r.student.payerId && <span className="block text-xs text-muted">Pagador: {payerName(r.student, payersById)}</span>}
                  </td>
                  <td>{billingPhone(r.student, payersById) || "—"}</td><td>{r.student.planId}</td><td>{formatBR(r.d.due)}</td><td>{-(r.d.daysLeft ?? 0)}</td>
                  <td className="text-right">{c?.kind === "send" && c.href ? <a href={c.href} target="_blank" rel="noreferrer" className="btn btn-olive btn-sm">Reativar</a> : <span className="badge b-check">Sem WhatsApp</span>}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={6} className="py-10 text-center text-muted">Nenhum aluno inativo.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
