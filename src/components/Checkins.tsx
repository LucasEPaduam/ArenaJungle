import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { nextMonth, previousMonth, type Reservation } from "@/lib/booking";
import { dayName } from "@/lib/closures";
import { formatBR, monthKey, monthTitle } from "@/lib/dates";

/** Antes do início da contagem, a tela mostra só isto. */
export function CountingNotice({ title, start }: { title: string; start: string }) {
  return (
    <>
      <PageTitle title={title} />
      <p className="card p-5 text-sm">A contagem começa em {formatBR(start)}</p>
    </>
  );
}

/** Período entre duas setas; `previous`/`next` nulos = fim do intervalo (seta apagada). */
function PeriodNav({ name, title, previous, next }: { name: "Mês" | "Ano"; title: string; previous: string | null; next: string | null }) {
  const arrow = (href: string | null, symbol: string, label: string) => href
    ? <Link href={href} aria-label={label} className="btn btn-ghost btn-sm min-h-11 min-w-11">{symbol}</Link>
    : <span aria-hidden className="btn btn-ghost btn-sm min-h-11 min-w-11 opacity-40">{symbol}</span>;
  return (
    <nav aria-label={name} className="mb-4 flex items-center justify-between gap-3">
      {arrow(previous, "←", `${name} anterior`)}
      <span className="text-sm font-bold uppercase tracking-wide">{title}</span>
      {arrow(next, "→", `Próximo ${name.toLowerCase()}`)}
    </nav>
  );
}

/** Setas de mês, do início da contagem até o mês atual. */
export function MonthNav({ month, start, today, href }: { month: string; start: string; today: string; href: (month: string) => string }) {
  return <PeriodNav name="Mês" title={monthTitle(month)}
    previous={month > monthKey(start) ? href(previousMonth(month)) : null}
    next={month < monthKey(today) ? href(nextMonth(month)) : null} />;
}

/** Setas de ano, do ano de início da contagem até o atual. */
export function YearNav({ year, start, today, href }: { year: string; start: string; today: string; href: (year: string) => string }) {
  return <PeriodNav name="Ano" title={year}
    previous={year > start.slice(0, 4) ? href(String(Number(year) - 1)) : null}
    next={year < today.slice(0, 4) ? href(String(Number(year) + 1)) : null} />;
}

/** Ano de um aluno: total e uma linha por mês com treino (de monthlyTotals), que abre o histórico do mês. */
export function YearSummary({ months, href }: { months: { month: string; total: number }[]; href: (month: string) => string }) {
  if (!months.length) return <p className="card p-5 text-sm text-muted">Nenhum treino neste ano.</p>;
  const total = months.reduce((sum, m) => sum + m.total, 0);
  return (
    <div className="card">
      <p className="h-display border-b border-line px-4 py-3 text-3xl">{total} {total === 1 ? "treino" : "treinos"}</p>
      <ul className="divide-y divide-line">
        {months.map((m) => (
          <li key={m.month}>
            <Link href={href(m.month)} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-semibold underline underline-offset-2">{monthTitle(m.month)}</span>
              <span className="font-bold">{m.total}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Total e lista dos treinos do mês (já filtrados e ordenados por studentTrainings). Aluno e admin. */
export function TrainingHistory({ trainings }: { trainings: Reservation[] }) {
  if (!trainings.length) return <p className="card p-5 text-sm text-muted">Nenhum treino neste mês.</p>;
  return (
    <div className="card">
      <p className="h-display border-b border-line px-4 py-3 text-3xl">{trainings.length} {trainings.length === 1 ? "treino" : "treinos"}</p>
      <ul className="divide-y divide-line">
        {trainings.map((r) => (
          <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 px-4 py-2.5 text-sm">
            <span className="font-semibold">{dayName(r.classDate)}, {formatBR(r.classDate).slice(0, 5)}</span>
            <span>{r.classTime}</span>
            <span className="text-muted">{r.modality}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
