import Link from "next/link";
import { resolvePlanChangeAction, resolvePrivacyAction } from "../actions";
import { Flash, PageTitle } from "@/components/ui";
import { formatBR } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Solicitações" };

export default async function Solicitacoes({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const r = repo();
  const [changes, privacy, students] = await Promise.all([r.listPlanChanges(), r.listPrivacyRequests(), r.listStudents()]);
  const who = new Map(students.map((s) => [s.id, s]));
  const nm = (id: string) => who.get(id)?.name ?? "—";
  return (
    <>
      <PageTitle title="Solicitações" sub="Pedidos feitos pelos alunos na área do aluno." />
      <Flash ok={sp.ok} erro={sp.erro} />
      <section className="card overflow-x-auto">
        <h2 className="h-display p-6 pb-2 text-2xl">Troca de plano</h2>
        <table className="tbl min-w-[720px]">
          <thead><tr><th>Data</th><th>Aluno</th><th>De → Para</th><th>Motivo</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.id}>
                <td>{formatBR(c.createdAt)}</td>
                <td><Link className="font-semibold hover:underline" href={`/admin/alunos/${c.studentId}`}>{nm(c.studentId)}</Link></td>
                <td>{who.get(c.studentId)?.planId} → <strong>{c.requestedPlanId}</strong></td>
                <td className="max-w-xs text-xs text-muted">{c.reason || "—"}</td>
                <td><span className={`badge ${c.status === "PENDENTE" ? "b-soon" : c.status === "APROVADO" ? "b-ok" : "b-inactive"}`}>{c.status}</span></td>
                <td className="text-right">
                  {c.status === "PENDENTE" && (
                    <form action={resolvePlanChangeAction} className="flex justify-end gap-2">
                      <input type="hidden" name="id" value={c.id} />
                      <button name="decision" value="aprovar" className="btn btn-primary btn-sm">Aprovar</button>
                      <button name="decision" value="recusar" className="btn btn-ghost btn-sm">Recusar</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!changes.length && <tr><td colSpan={6} className="py-8 text-center text-muted">Nenhum pedido.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card mt-6 overflow-x-auto">
        <h2 className="h-display p-6 pb-2 text-2xl">Privacidade (LGPD)</h2>
        <table className="tbl min-w-[720px]">
          <thead><tr><th>Data</th><th>Aluno</th><th>Pedido</th><th>Mensagem</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {privacy.map((p) => (
              <tr key={p.id}>
                <td>{formatBR(p.createdAt)}</td>
                <td><Link className="font-semibold hover:underline" href={`/admin/alunos/${p.studentId}`}>{nm(p.studentId)}</Link></td>
                <td>{p.kind}</td><td className="max-w-xs text-xs text-muted">{p.message || "—"}</td>
                <td><span className={`badge ${p.status === "PENDENTE" ? "b-soon" : "b-ok"}`}>{p.status}</span></td>
                <td className="text-right">{p.status === "PENDENTE" && <form action={resolvePrivacyAction}><input type="hidden" name="id" value={p.id} /><button className="btn btn-ghost btn-sm">Marcar atendido</button></form>}</td>
              </tr>
            ))}
            {!privacy.length && <tr><td colSpan={6} className="py-8 text-center text-muted">Nenhum pedido.</td></tr>}
          </tbody>
        </table>
        <p className="p-4 text-xs text-muted">Para atender uma exclusão, abra o aluno e use “Excluir dados do aluno (LGPD)”.</p>
      </section>
    </>
  );
}
