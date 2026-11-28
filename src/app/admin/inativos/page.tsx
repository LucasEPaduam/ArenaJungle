import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { collectFor } from "@/lib/collect";
import { formatBR } from "@/lib/dates";
import { loadAdminData } from "@/lib/services";

export const metadata = { title: "Inativos" };

export default async function Inativos() {
  const { rows, settings } = await loadAdminData();
  const list = rows.filter((r) => r.d.situation === "INATIVO").sort((a, b) => (a.d.due ?? "").localeCompare(b.d.due ?? ""));
  return (
    <>
      <PageTitle title="Inativos" sub={`Alunos com mais de ${settings.inactivateAfterDays} dias de atraso. Um novo pagamento reativa automaticamente.`} />
      <div className="card overflow-x-auto">
        <table className="tbl min-w-[640px]">
          <thead><tr><th>Aluno</th><th>WhatsApp</th><th>Plano</th><th>Venceu em</th><th>Dias de atraso</th><th /></tr></thead>
          <tbody>
            {list.map((r) => {
              const c = collectFor(r, settings)!;
              return (
                <tr key={r.student.id} className="row-inactive">
                  <td><Link href={`/admin/alunos/${r.student.id}`} className="font-semibold hover:underline">{r.student.name}</Link></td>
                  <td>{r.student.whatsapp}</td><td>{r.student.planId}</td><td>{formatBR(r.d.due)}</td><td>{-(r.d.daysLeft ?? 0)}</td>
                  <td className="text-right"><a href={c.href} target="_blank" rel="noreferrer" className="btn btn-olive btn-sm">Reativar</a></td>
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
