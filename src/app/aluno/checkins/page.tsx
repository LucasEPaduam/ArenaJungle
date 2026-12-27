import { CountingNotice, MonthNav, TrainingHistory } from "@/components/Checkins";
import { MemberTabs } from "@/components/MemberTabs";
import { PageTitle } from "@/components/ui";
import { countingMonth, countingStarted, lastDayOfMonth, studentTrainings, trainingStart } from "@/lib/booking";
import { bookingClock } from "@/lib/bookingService";
import { repo } from "@/lib/repo";
import { requireStudent, resolveStudentId } from "@/lib/session";

export const metadata = { title: "Meus check-ins" };

export default async function MeusCheckins({ searchParams }: { searchParams: Promise<{ aluno?: string; mes?: string }> }) {
  const me = await requireStudent();
  const q = await searchParams;
  const selected = resolveStudentId(me, q.aluno);
  const today = bookingClock().date;
  const start = trainingStart(repo().mode);
  if (!countingStarted(today, start)) return <CountingNotice title="Meus check-ins" start={start} />;

  const month = countingMonth(q.mes, today, start);
  const [students, reservations] = await Promise.all([
    repo().listStudents(),
    repo().listReservations({ from: `${month}-01`, to: lastDayOfMonth(month), studentIds: [selected] }),
  ]);
  return (
    <>
      <PageTitle title="Meus check-ins" />
      <MemberTabs members={students.filter((x) => me.familyIds.includes(x.id))} selected={selected} path="/aluno/checkins" />
      <MonthNav month={month} start={start} today={today} href={(m) => `/aluno/checkins?aluno=${selected}&mes=${m}`} />
      <TrainingHistory trainings={studentTrainings(reservations, selected, month, start)} />
    </>
  );
}
