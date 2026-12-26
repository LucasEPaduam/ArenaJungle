import { PageTitle, Stat } from "@/components/ui";
import { report } from "@/lib/rules";
import { loadAdminData } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { CHANNELS } from "@/lib/types";
import { brl } from "@/lib/validators";

export const metadata = { title: "Relatório" };

function Bars({ items, money = false }: { items: { label: string; value: number }[]; money?: boolean }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[120px_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-muted">{i.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-brand" style={{ width: `${(i.value / max) * 100}%` }} /></span>
          <span className="w-16 text-right font-semibold tabular-nums">{money ? brl(i.value) : i.value}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function Relatorio() {
  await requireAdmin();
  const { rows, payments, plans, today } = await loadAdminData();
  const rep = report(rows, payments, today);
  const max = Math.max(1, ...rep.months.map((m) => m.total));
  const W = 720, H = 220, pad = 28, bw = (W - pad * 2) / rep.months.length;
  const porPlano = rep.countBy(plans.map((p) => p.id), (r) => r.student.planId);
  const porCanal = rep.countBy(CHANNELS, (r) => r.student.channel as (typeof CHANNELS)[number]);
  const ativos = rows.filter((r) => r.d.situation === "ATIVO");
  const situacao = [
    { label: "Em dia", value: ativos.filter((r) => (r.d.daysLeft ?? -1) >= 0).length },
    { label: "Vencidos", value: ativos.filter((r) => (r.d.daysLeft ?? 0) < 0).length },
    { label: "Inativos", value: rows.filter((r) => r.d.situation === "INATIVO").length },
  ];

  return (
    <>
      <PageTitle title="Relatório" sub="Receita, base de alunos e inadimplência." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Receita do mês" value={brl(rep.receitaMes)} hint={`${rep.pagMes} pagamentos`} />
        <Stat label="Alunos ativos" value={rep.ativos} />
        <Stat label="Receita mensal prevista" value={brl(rep.receitaPrevista)} />
        <Stat label="Inadimplência" value={`${(rep.inadimplencia * 100).toFixed(1).replace(".", ",")}%`} hint={`${rep.vencidos} vencidos ÷ ${rep.ativos} ativos`} tone={rep.inadimplencia > 0.15 ? "bad" : undefined} />
      </div>

      <section className="card mt-6 p-6">
        <h2 className="h-display text-2xl">Receita dos últimos 12 meses</h2>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" role="img" aria-label="Gráfico de barras da receita mensal">
          {rep.months.map((m, i) => {
            const h = (m.total / max) * (H - 60);
            const x = pad + i * bw;
            return (
              <g key={m.key}>
                <rect x={x + 6} y={H - 30 - h} width={bw - 12} height={Math.max(h, 1)} rx={4} fill="var(--brand)" opacity={m.total ? 1 : 0.25} />
                {m.total > 0 && <text x={x + bw / 2} y={H - 36 - h} textAnchor="middle" fontSize="10" fill="var(--muted)">{Math.round(m.total)}</text>}
                <text x={x + bw / 2} y={H - 12} textAnchor="middle" fontSize="11" fill="var(--muted)">{m.label}</text>
              </g>
            );
          })}
          <line x1={pad} x2={W - pad} y1={H - 30} y2={H - 30} stroke="var(--line)" />
        </svg>
        <p className="hint">Total do ano: {brl(rep.receitaAno)}</p>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-6"><h2 className="h-display mb-4 text-2xl">Ativos por plano</h2><Bars items={porPlano} /></section>
        <section className="card p-6"><h2 className="h-display mb-4 text-2xl">Ativos por canal</h2><Bars items={porCanal} /></section>
        <section className="card p-6"><h2 className="h-display mb-4 text-2xl">Situação</h2><Bars items={situacao} /></section>
      </div>
    </>
  );
}
