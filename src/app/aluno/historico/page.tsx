import { MemberTabs } from "@/components/MemberTabs";
import { PageTitle } from "@/components/ui";
import { formatBR } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireStudent, resolveStudentId } from "@/lib/session";
import { brl } from "@/lib/validators";

export const metadata = { title: "Histórico" };

export default async function Historico({ searchParams }: { searchParams: Promise<{ aluno?: string }> }) {
  const me = await requireStudent();
  const selected = resolveStudentId(me, (await searchParams).aluno);
  const members = (await repo().listStudents()).filter((x) => me.familyIds.includes(x.id));
  const pays = (await repo().listPayments(selected)).reverse();
  return (
    <>
      <PageTitle title="Histórico" sub="Pagamentos registrados pela Arena." />
      <MemberTabs members={members} selected={selected} path="/aluno/historico" />
      <div className="card overflow-x-auto">
        <table className="tbl min-w-[480px]">
          <thead><tr><th>Data</th><th>Forma</th><th>Plano</th><th className="text-right">Valor</th></tr></thead>
          <tbody>
            {pays.map((p) => (
              <tr key={p.id}>
                <td>{formatBR(p.date)}</td><td>{p.method}</td>
                <td>{p.planId}{p.enrollmentFee > 0 && <span className="hint block">inclui matrícula {brl(p.enrollmentFee)}</span>}</td>
                <td className="text-right font-semibold">{brl(p.total)}</td>
              </tr>
            ))}
            {!pays.length && <tr><td colSpan={4} className="py-8 text-center text-muted">Nenhum pagamento registrado ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
