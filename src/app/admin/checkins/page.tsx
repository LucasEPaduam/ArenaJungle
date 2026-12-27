import Link from "next/link";
import { CountingNotice, MonthNav, YearNav } from "@/components/Checkins";
import { PageTitle } from "@/components/ui";
import { RANKING_FILTERS } from "@/config/booking";
import { countingMonth, countingStarted, countingYear,lastDayOfMonth, ranking, rankingFilter, trainingStart } from "@/lib/booking";
import { bookingClock } from "@/lib/bookingService";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Check-ins" };

export default async function AdminCheckins({ searchParams }: { searchParams: Promise<{ mes?: string; ano?: string; filtro?: string }> }) {
  await requireAdmin();
  const q = await searchParams;
  const today = bookingClock().date;
  const start = trainingStart(repo().mode);
  if (!countingStarted(today, start)) return <CountingNotice title="Check-ins" start={start} />;

  // com ?ano= é a visão Ano; sem ele, a visão Mês (padrão)
  const yearly = q.ano !== undefined;
  const month = countingMonth(q.mes, today, start);
  const year = countingYear(q.ano, today, start);
  const period = yearly ? year : month;
  const query = yearly ? `ano=${year}` : `mes=${month}`;
  const filter = rankingFilter(q.filtro);
  const [students, reservations] = await Promise.all([
    repo().listStudents(),
    repo().listReservations(yearly ? { from: `${year}-01-01`, to: `${year}-12-31` } : { from: `${month}-01`, to: lastDayOfMonth(month) }),
  ]);
  const rows = ranking(students, reservations, period, start, filter);
  const tab = (href: string, label: string, active: boolean) => (
    <Link key={label} href={href} aria-current={active ? "page" : undefined} className={`btn btn-sm ${active ? "btn-olive" : "btn-ghost"}`}>{label}</Link>
  );

  return (
    <>
      <PageTitle title="Check-ins" />
      <nav aria-label="Visão" className="mb-4 flex gap-2">
        {tab(`/admin/checkins?filtro=${filter}`, "Mês", !yearly)}
        {tab(`/admin/checkins?ano=${today.slice(0, 4)}&filtro=${filter}`, "Ano", yearly)}
      </nav>
      {yearly
        ? <YearNav year={year} start={start} today={today} href={(y) => `/admin/checkins?ano=${y}&filtro=${filter}`} />
        : <MonthNav month={month} start={start} today={today} href={(m) => `/admin/checkins?mes=${m}&filtro=${filter}`} />}
      <nav aria-label="Categoria" className="mb-4 flex flex-wrap gap-2">
        {RANKING_FILTERS.map((f) => tab(`/admin/checkins?${query}&filtro=${f.key}`, f.label, f.key === filter))}
      </nav>
      {rows.length ? (
        <ol className="card divide-y divide-line">
          {rows.map((row) => (
            <li key={row.id}>
              <Link href={`/admin/checkins/${row.id}?${query}&filtro=${filter}`} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="w-9 shrink-0 font-bold">{row.position}º</span>
                <span className="min-w-0 flex-1 font-semibold underline underline-offset-2">{row.name}</span>
                <span className="shrink-0 font-bold">{row.total}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : <p className="card p-5 text-sm text-muted">Nenhum treino neste {yearly ? "ano" : "mês"}.</p>}
    </>
  );
}
