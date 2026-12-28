import Link from "next/link";
import { CloseDetailsButton } from "@/components/CloseDetailsButton";
import { Lousa } from "@/components/Lousa";
import { MemberTabs } from "@/components/MemberTabs";
import { Flash, PageTitle } from "@/components/ui";
import { BOOKING, PLAN_BOOKING } from "@/config/booking";
import { SCHEDULE } from "@/config/site";
import {
  canCancel, classesOn, evaluateBooking, firstBlock, inGoodStanding, isDayOpen, occupiesSeat, OPENS_LATER, seatsTaken, STATUS_LABEL,
  weekRange, weekUsage, weekdayIndex,
} from "@/lib/booking";
import { bookingAvailable, bookingClock } from "@/lib/bookingService";
import { simulatedLabel } from "@/lib/clock";
import { closureFor, closureLabel, closuresOn, isDayClosed, upcomingClosures } from "@/lib/closures";
import { addDays, formatBR } from "@/lib/dates";
import { buildRows, firstName } from "@/lib/rules";
import { loadBase } from "@/lib/services";
import { requireStudent, resolveStudentId } from "@/lib/session";
import { cancelarAula, reservarAula } from "./actions";

export const metadata = { title: "Aulas" };

export default async function Aulas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; aluno?: string; dia?: string }> }) {
  const sp = await searchParams;
  const me = await requireStudent();
  const { r, plans, settings, today } = await loadBase();
  const students = await r.listStudents();
  const family = buildRows(students.filter((x) => me.familyIds.includes(x.id)), [], plans, settings, today)
    .sort((a, b) => me.familyIds.indexOf(a.student.id) - me.familyIds.indexOf(b.student.id));
  const selected = resolveStudentId(me, sp.aluno);
  const { student: s, d } = family.find((x) => x.student.id === selected)!;

  const dia = sp.dia === "amanha" ? "amanha" : "hoje";
  const now = bookingClock();
  const tomorrow = addDays(now.date, 1);
  const tomorrowOpen = isDayOpen(now, tomorrow);
  // antes da abertura, as aulas de amanhã não aparecem
  const hidden = dia === "amanha" && !tomorrowOpen;
  const date = dia === "hoje" ? now.date : tomorrow;
  const dayLabel = (iso: string) => `${SCHEDULE.days[weekdayIndex(iso)] ?? "Dom"}, ${formatBR(iso).slice(0, 5)}`;
  const tab = (key: "hoje" | "amanha", label: string, iso: string) => (
    <Link key={key} href={`/aluno/aulas?aluno=${s.id}&dia=${key}`} aria-current={dia === key ? "true" : undefined}
      className={`btn flex-1 flex-col gap-0 py-2 ${dia === key ? "btn-primary" : "btn-ghost"}`}>
      <span>{label}</span><span className="text-[11px] font-semibold opacity-80">{dayLabel(iso)}</span>
    </Link>
  );

  const header = <PageTitle title="Aulas" sub={simulatedLabel() ?? "Faça o check-in para hoje ou amanhã."} />;
  if (!(await bookingAvailable()))
    return (
      <>
        {header}
        <p role="status" className="card p-6 text-sm">O check-in de aulas ainda não está disponível. Fale com a recepção para garantir a sua vaga.</p>
      </>
    );

  // lousa no lugar dos horários: domingo ou dia totalmente fechado (vale para amanhã mesmo antes da abertura)
  const closures = await r.listClosures();
  const sunday = !classesOn(date).length;
  const dayClosed = isDayClosed(closures, date);
  const shown = dayClosed ? closuresOn(closures, date) : [];
  const notices = upcomingClosures(closures, now.date, settings.closureNoticeDays).filter((c) => !shown.includes(c));
  // "amanhã abre às 21:00" só quando amanhã vai ter aula
  const tomorrowHasClass = classesOn(tomorrow).length > 0 && !isDayClosed(closures, tomorrow);

  // com amanhã fechado, o contador mostra a semana atual
  const weekDate = hidden ? now.date : date;
  const week = weekRange(weekDate);
  const [own, sameDay] = await Promise.all([
    r.listReservations({ from: week.start, to: week.end, studentIds: [s.id] }),
    r.listReservations({ from: date, to: date }),
  ]);
  const rule = PLAN_BOOKING[s.planId];
  // só as aulas do plano do aluno escolhido
  const classes = classesOn(date).filter((c) => rule?.codes.includes(c.code));
  const usage = weekUsage(own, s.planId, weekDate);
  const eligible = inGoodStanding(d);
  const family2 = family.length > 1;

  return (
    <>
      {header}
      <Flash ok={sp.ok} erro={sp.erro} />
      <MemberTabs members={family.map((m) => m.student)} selected={s.id} path="/aluno/aulas" />
      {notices.length > 0 && (
        <div className="mb-4 space-y-2">
          {notices.map((c) => (
            <Lousa key={c.id} small role="note" title={closureLabel(c)}><p>{c.message}</p></Lousa>
          ))}
        </div>
      )}
      <nav aria-label="Dia" className="mb-4 flex gap-2">
        {tab("hoje", "Hoje", now.date)}
        {tab("amanha", "Amanhã", tomorrow)}
      </nav>
      <p className="mb-4 text-sm text-muted">
        {family2 && <>{firstName(s.name)} · </>}
        <strong className="text-fg">{usage.used} de {usage.limit} {usage.limit === 1 ? "aula" : "aulas"}</strong> nesta semana ({formatBR(week.start).slice(0, 5)} a {formatBR(week.end).slice(0, 5)}).
      </p>
      {!eligible && (
        <p role="status" className="b-overdue mb-4 rounded-md px-4 py-3 text-sm font-semibold">
          O plano {family2 ? `de ${firstName(s.name)} ` : ""}está vencido ou aguardando confirmação. Regularize na recepção para voltar a fazer check-in.
        </p>
      )}

      {!tomorrowOpen && !hidden && tomorrowHasClass && <p className="mb-4 text-sm text-muted">{OPENS_LATER}</p>}

      {sunday ? (
        <Lousa title="Domingo é dia de descanso"><p>A selva também dorme. Até segunda!</p></Lousa>
      ) : dayClosed ? (
        <Lousa title="Box fechado">
          {[...new Set(shown.map((c) => c.message))].map((m) => <p key={m} className="mt-2">{m}</p>)}
        </Lousa>
      ) : hidden ? (
        <p role="status" className="card p-6 text-sm font-semibold">{OPENS_LATER}</p>
      ) : classes.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Não há aulas do seu plano {dia === "hoje" ? "hoje" : "amanhã"}.</p>
      ) : (
        <ul className="space-y-3">
          {classes.map((cls) => {
            const closed = closureFor(closures, cls.date, cls.time);
            if (closed)
              return (
                <li key={cls.time} className="card">
                  <details>
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4">
                      <span className="opacity-50">
                        <span className="h-display block text-3xl leading-none">{cls.time}</span>
                        <span className="mt-1 block text-sm font-semibold">{cls.modality}</span>
                      </span>
                      <span className="badge b-inactive">Fechada</span>
                    </summary>
                    <p className="break-words border-t border-line p-4 text-sm">{closed.message}</p>
                  </details>
                </li>
              );
            const seats = seatsTaken(sameDay, cls.date, cls.time);
            const mine = own.find((x) => x.classDate === cls.date && x.classTime === cls.time && occupiesSeat(x));
            const cancelable = mine?.status === "reservado" && canCancel(now, cls.date, cls.time);
            const block = mine ? null : firstBlock(evaluateBooking({ now, cls, planId: s.planId, member: { situation: d.situation, daysLeft: d.daysLeft }, own, seats, capacity: settings.classCapacity, actor: "aluno" }));
            return (
              <li key={cls.time} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="h-display text-3xl leading-none">{cls.time}</p>
                  <p className="mt-1 text-sm font-semibold">{cls.modality}</p>
                  <p className="text-xs text-muted">{seats} de {settings.classCapacity} vagas{seats >= settings.classCapacity ? " · cheia" : ""}</p>
                </div>
                <div className="flex max-w-full flex-col items-end gap-1.5 text-right">
                  {mine && <span className={`badge ${mine.status === "faltou" ? "b-overdue" : "b-ok"}`}>{STATUS_LABEL[mine.status]}</span>}
                  {mine && cancelable && (
                    <details className="flex flex-col items-end">
                      <summary className="btn btn-ghost btn-sm max-md:min-h-11 cursor-pointer list-none">Cancelar check-in</summary>
                      <form action={cancelarAula} className="b-soon mt-2 max-w-[16rem] rounded-md p-3 text-left text-xs">
                        <input type="hidden" name="aluno" value={s.id} /><input type="hidden" name="dia" value={dia} /><input type="hidden" name="reserva" value={mine.id} />
                        <p>Cancelar o check-in das <strong>{cls.time}</strong>?</p>
                        <div className="mt-2 flex flex-wrap gap-3">
                          <button className="btn btn-danger btn-sm max-md:min-h-11">Sim, cancelar</button>
                          <CloseDetailsButton>Voltar</CloseDetailsButton>
                        </div>
                      </form>
                    </details>
                  )}
                  {mine?.status === "reservado" && !cancelable && <span className="max-w-[16rem] text-xs text-muted">Encerrada: só a recepção pode remover.</span>}
                  {!mine && block && <span className="max-w-[16rem] text-sm font-semibold text-muted">{block}</span>}
                  {!mine && !block && (
                    <form action={reservarAula}>
                      <input type="hidden" name="aluno" value={s.id} /><input type="hidden" name="dia" value={dia} />
                      <input type="hidden" name="data" value={cls.date} /><input type="hidden" name="hora" value={cls.time} />
                      <button className="btn btn-primary">Fazer check-in</button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-5 text-xs text-muted">
        O check-in fecha {BOOKING.closeMinutes} minutos antes de cada aula; até lá você pode cancelar ou trocar de horário. O Jungle Aulão não conta no limite da semana. Os horários podem mudar: confirme com a recepção.
      </p>
    </>
  );
}
