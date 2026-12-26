import Link from "next/link";
import { Fragment } from "react";
import { KIND_ROW, PageTitle, Stat, StatusBadge } from "@/components/ui";
import { collectGroup } from "@/lib/collect";
import { formatBR } from "@/lib/dates";
import { billingGroups } from "@/lib/rules";
import { loadAdminData } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { brl } from "@/lib/validators";

export const metadata = { title: "Cobrança" };

export default async function Cobranca() {
  await requireAdmin();
  const { rows, settings, payersById } = await loadAdminData();
  const ativos = rows.filter((r) => r.d.situation === "ATIVO" && r.d.daysLeft !== null);
  const hoje = ativos.filter((r) => r.d.daysLeft === 0).length;
  const proximos = ativos.filter((r) => r.d.daysLeft! > 0 && r.d.daysLeft! <= settings.reminderDays).length;
  const atraso = ativos.filter((r) => r.d.daysLeft! < 0).length;
  const pre = rows.filter((r) => r.d.situation === "PRÉ-CADASTRO").length;
  // Uma linha (e uma mensagem) por pagador e fase, do menor vencimento para o maior.
  const list = billingGroups(rows, payersById, settings);

  return (
    <>
      <PageTitle title="Cobrança" sub="Quem precisa de um aviso hoje, agrupado por pagador. Um clique abre o WhatsApp com a mensagem certa." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vencem hoje" value={hoje} />
        <Stat label={`Vencem em até ${settings.reminderDays} dias`} value={proximos} />
        <Stat label="Em atraso" value={atraso} tone={atraso ? "bad" : undefined} />
        <Stat label="Pré-cadastros pendentes" value={pre} />
      </div>
      <div className="card mt-6 overflow-x-auto">
        <table className="tbl min-w-[900px]">
          <thead><tr><th>Aluno(s)</th><th>WhatsApp do pagador</th><th>Plano</th><th className="text-right">Valor total</th><th>Menor vencimento</th><th>Status</th><th>Mensagem</th><th /></tr></thead>
          <tbody>
            {list.map((g) => {
              const c = collectGroup(g, settings);
              return (
                <tr key={g.id} className={KIND_ROW[g.statusKind]}>
                  <td>
                    {g.members.map((m, i) => (
                      <Fragment key={m.student.id}>
                        {i > 0 && (i === g.members.length - 1 ? " e " : ", ")}
                        <Link href={`/admin/alunos/${m.student.id}`} className="font-semibold hover:underline">{m.student.name}</Link>
                      </Fragment>
                    ))}
                    {!g.selfOnly && <span className="block text-xs text-muted">Pagador: {g.payerName}</span>}
                  </td>
                  <td>{g.whatsapp || "—"}</td>
                  <td>{g.members.length > 1 ? `${g.members.length} alunos` : g.members[0].student.planId}</td>
                  <td className="text-right font-semibold">{brl(g.total)}</td>
                  <td>{formatBR(g.due)}</td>
                  <td><StatusBadge kind={g.statusKind}>{g.statusText}</StatusBadge></td>
                  <td className="text-xs text-muted">{c.typeLabel}</td>
                  <td className="text-right">{c.href ? <a href={c.href} target="_blank" rel="noreferrer" className="btn btn-olive btn-sm">Cobrar</a> : <span className="badge b-check">Sem WhatsApp</span>}</td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={8} className="py-10 text-center text-muted">Ninguém para cobrar hoje. 🎉</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
