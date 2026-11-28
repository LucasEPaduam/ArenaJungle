import Link from "next/link";
import { KIND_ROW, PageTitle, Stat, StatusBadge } from "@/components/ui";
import { collectFor } from "@/lib/collect";
import { formatBR } from "@/lib/dates";
import { loadAdminData } from "@/lib/services";
import { brl } from "@/lib/validators";

export const metadata = { title: "Cobrança" };

export default async function Cobranca() {
  const { rows, settings } = await loadAdminData();
  const ativos = rows.filter((r) => r.d.situation === "ATIVO" && r.d.daysLeft !== null);
  const hoje = ativos.filter((r) => r.d.daysLeft === 0).length;
  const proximos = ativos.filter((r) => r.d.daysLeft! > 0 && r.d.daysLeft! <= settings.reminderDays).length;
  const atraso = ativos.filter((r) => r.d.daysLeft! < 0).length;
  const pre = rows.filter((r) => r.d.situation === "PRÉ-CADASTRO").length;
  // Urgência: quem venceu há mais tempo (ou vence antes) vem primeiro.
  const list = ativos.filter((r) => r.d.message && r.d.message < 5).sort((a, b) => a.d.daysLeft! - b.d.daysLeft!);

  return (
    <>
      <PageTitle title="Cobrança" sub="Quem precisa de um aviso hoje. Um clique abre o WhatsApp com a mensagem certa." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Vencem hoje" value={hoje} />
        <Stat label={`Vencem em até ${settings.reminderDays} dias`} value={proximos} />
        <Stat label="Em atraso" value={atraso} tone={atraso ? "bad" : undefined} />
        <Stat label="Pré-cadastros pendentes" value={pre} />
      </div>
      <div className="card mt-6 overflow-x-auto">
        <table className="tbl min-w-[900px]">
          <thead><tr><th>Aluno</th><th>WhatsApp</th><th>Plano</th><th className="text-right">Valor</th><th>Vencimento</th><th>Status</th><th>Mensagem</th><th /></tr></thead>
          <tbody>
            {list.map((r) => {
              const c = collectFor(r, settings)!;
              return (
                <tr key={r.student.id} className={KIND_ROW[r.d.statusKind]}>
                  <td><Link href={`/admin/alunos/${r.student.id}`} className="font-semibold hover:underline">{r.student.name}</Link></td>
                  <td>{r.student.whatsapp}</td><td>{r.student.planId}</td>
                  <td className="text-right font-semibold">{brl(r.d.value)}</td>
                  <td>{formatBR(r.d.due)}</td>
                  <td><StatusBadge kind={r.d.statusKind}>{r.d.statusText}</StatusBadge></td>
                  <td className="text-xs text-muted">{c.typeLabel}</td>
                  <td className="text-right"><a href={c.href} target="_blank" rel="noreferrer" className="btn btn-olive btn-sm">Cobrar</a></td>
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
