import Link from "next/link";
import { notFound } from "next/navigation";
import { CountingNotice, MonthNav, TrainingHistory, YearNav, YearSummary } from "@/components/Checkins";
import { PageTitle } from "@/components/ui";
import { countingMonth, countingStarted, countingYear, lastDayOfMonth, monthlyTotals, rankingFilter, studentTrainings, trainingStart } from "@/lib/booking";
import { bookingClock } from "@/lib/bookingService";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Check-ins do aluno" };

export default async function AdminCheckinsAluno({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mes?: string; ano?: string; filtro?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const q = await searchParams;
  const today = bookingClock().date;
  const start = trainingStart(repo().mode);
  if (!countingStarted(today, start)) return <CountingNotice title="Check-ins" start={start} />;

  const student = (await repo().listStudents()).find((x) => x.id === id);
  if (!student) notFound();
  const filter = rankingFilter(q.filtro);
  const year = q.ano === undefined ? null : countingYear(q.ano, today, start);
  const back = (href: string, label: string) => <Link href={href} className="btn btn-ghost btn-sm">{label}</Link>;

  // ?ano= sem ?mes=: o ano do aluno. Com ?mes=: o histórico do mês (vindo do ranking mensal ou do ano).
  if (year && q.mes === undefined) {
    const reservations = await repo().listReservations({ from: `${year}-01-01`, to: `${year}-12-31`, studentIds: [id] });
    return (
      <>
        <PageTitle title={student.name} actions={back(`/admin/checkins?ano=${year}&filtro=${filter}`, "Voltar ao ranking")} />
        <YearNav year={year} start={start} today={today} href={(y) => `/admin/checkins/${id}?ano=${y}&filtro=${filter}`} />
        <YearSummary months={monthlyTotals(reservations, id, year, start)} href={(m) => `/admin/checkins/${id}?ano=${year}&mes=${m}&filtro=${filter}`} />
      </>
    );
  }

  const month = countingMonth(q.mes, today, start);
  const origin = year ? `ano=${year}&` : "";
  const reservations = await repo().listReservations({ from: `${month}-01`, to: lastDayOfMonth(month), studentIds: [id] });

  return (
    <>
      <PageTitle title={student.name}
        actions={year
          ? back(`/admin/checkins/${id}?ano=${year}&filtro=${filter}`, `Voltar a ${year}`)
          : back(`/admin/checkins?mes=${month}&filtro=${filter}`, "Voltar ao ranking")} />
      <MonthNav month={month} start={start} today={today} href={(m) => `/admin/checkins/${id}?${origin}mes=${m}&filtro=${filter}`} />
      <TrainingHistory trainings={studentTrainings(reservations, id, month, start)} />
    </>
  );
}
