import Link from "next/link";
import { Flash, KIND_ROW, PageTitle, Stat, StatusBadge } from "@/components/ui";
import { collector } from "@/lib/collect";
import { formatBR } from "@/lib/dates";
import { billingPhone, dashboard, firstName, payerName } from "@/lib/rules";
import { loadAdminData } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { brl } from "@/lib/validators";

const FILTERS = [
  ["todos", "Todos"], ["ativos", "Ativos"], ["vencidos", "Vencidos"], ["hoje", "Vencem em até 3 dias"], ["inativos", "Inativos"], ["pre", "Pré-cadastro"],
] as const;

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string; f?: string; ok?: string; erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const { rows, settings, today, payersById } = await loadAdminData();
  const collect = collector(rows, payersById, settings);
  const dash = dashboard(rows, today);
  const f = sp.f ?? "todos";
  const q = (sp.q ?? "").trim().toLowerCase();

  const list = rows.filter((r) => {
    if (q && !`${r.student.name} ${r.student.whatsapp} ${r.student.email} ${payerName(r.student, payersById)} ${billingPhone(r.student, payersById)}`.toLowerCase().includes(q)) return false;
    switch (f) {
      case "ativos": return r.d.situation === "ATIVO";
      case "vencidos": return r.d.situation === "ATIVO" && (r.d.daysLeft ?? 1) < 0;
      case "hoje": return r.d.situation === "ATIVO" && r.d.daysLeft !== null && r.d.daysLeft >= 0 && r.d.daysLeft <= settings.reminderDays;
      case "inativos": return r.d.situation === "INATIVO";
      case "pre": return r.d.situation === "PRÉ-CADASTRO";
      default: return true;
    }
  });

  return (
    <>
      <PageTitle title="Clientes" sub="Matrículas, vencimentos e cobranças em um só lugar." actions={<Link href="/admin/alunos/novo" className="btn btn-primary">+ Novo aluno</Link>} />
      <Flash ok={sp.ok} erro={sp.erro} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        <Stat label="Total de alunos" value={dash.total} />
        <Stat label="Em dia" value={dash.emDia} tone="good" />
        <Stat label="Vencidos" value={dash.vencidos} tone={dash.vencidos ? "bad" : undefined} hint={`${brl(dash.valorAReceber)} a receber`} />
        <Stat label="Novos (30 dias)" value={dash.novos} />
        <Stat label="Recorrentes" value={dash.recorrentes} hint="mais de 1 pagamento" />
        <Stat label="Ativos" value={dash.ativos} />
        <Stat label="Inativos" value={dash.inativos} />
        <Stat label="Pré-cadastros" value={dash.preCadastros} hint="aguardando matrícula" />
        <Stat label="Receita mensal prevista" value={brl(dash.receitaPrevista)} hint="dos alunos ativos" />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {FILTERS.map(([k, label]) => (
          <Link key={k} href={`/admin?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={f === k ? "true" : undefined}
            className={`btn btn-sm ${f === k ? "btn-primary" : "btn-ghost"}`}>{label}</Link>
        ))}
        <form className="ml-auto flex gap-2" action="/admin">
          <input type="hidden" name="f" value={f} />
          <input name="q" defaultValue={sp.q} placeholder="Buscar nome, WhatsApp, e-mail" className="input w-64" aria-label="Buscar aluno" />
          <button className="btn btn-ghost btn-sm">Buscar</button>
        </form>
      </div>

      <div className="card mt-4 overflow-x-auto">
        <table className="tbl min-w-[980px]">
          <thead>
            <tr><th>Aluno</th><th>Plano</th><th>Entrada</th><th>Vencimento</th><th>Status</th><th>Pagamento</th><th className="text-right">Valor</th><th /></tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const c = collect(r);
              const warn = /[⚠💡]/.test(r.student.notes);
              return (
                <tr key={r.student.id} className={KIND_ROW[r.d.statusKind]}>
                  <td>
                    <Link href={`/admin/alunos/${r.student.id}`} className="font-semibold hover:underline">{r.student.name}</Link>
                    {warn && <span title={r.student.notes} className="ml-2 text-[var(--soon)]">⚠</span>}
                    <span className="block text-xs text-muted">{r.student.payerId ? `Pagador: ${payerName(r.student, payersById)} · ${billingPhone(r.student, payersById)}` : r.student.whatsapp}</span>
                  </td>
                  <td>{r.student.planId}</td>
                  <td>{formatBR(r.student.entryDate)}</td>
                  <td>{formatBR(r.d.due)}</td>
                  <td><StatusBadge kind={r.d.statusKind}>{r.d.statusText}</StatusBadge></td>
                  <td><span className={`badge ${r.d.paid === "PAGO" ? "b-ok" : "b-inactive"}`}>{r.d.paid}</span></td>
                  <td className="text-right font-semibold">{brl(r.d.value)}</td>
                  <td className="text-right">
                    {c?.kind === "joined" ? <Link href={`/admin/alunos/${c.leader.id}`} title={c.typeLabel} className="text-xs text-muted hover:underline">↗ junto com {firstName(c.leader.name)}</Link>
                      : c ? (c.href ? <a href={c.href} target="_blank" rel="noreferrer" title={c.typeLabel} className="btn btn-olive btn-sm">{c.label}</a> : <span className="badge b-check">Sem WhatsApp</span>)
                      : r.d.situation === "PRÉ-CADASTRO" ? <Link href={`/admin/alunos/${r.student.id}`} className="btn btn-primary btn-sm">Matricular</Link> : null}
                  </td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={8} className="py-10 text-center text-muted">Nenhum aluno encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Cores: <span className="b-today badge">vence hoje</span> <span className="b-soon badge">1 a 3 dias</span> <span className="b-overdue badge">vencido</span> <span className="b-inactive badge">inativo</span> <span className="b-pre badge">pré-cadastro</span>
      </p>
    </>
  );
}
