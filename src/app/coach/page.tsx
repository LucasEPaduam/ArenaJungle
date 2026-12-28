import Link from "next/link";
import { Flash, PageTitle } from "@/components/ui";
import { SCHEDULE } from "@/config/site";
import { awaitingAttendance, canMarkAbsent, classesOn, isAttended, occupiesSeat, seatsTaken, STATUS_LABEL, weekdayIndex } from "@/lib/booking";
import { bookingAvailable, bookingClock } from "@/lib/bookingService";
import { simulatedLabel } from "@/lib/clock";
import { closureFor } from "@/lib/closures";
import { previousClassDay } from "@/lib/coach";
import { formatBR } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireCoach } from "@/lib/session";
import { confirmarTodos, falta, incluir, presenca } from "./actions";

export const metadata = { title: "Aulas" };

/** Aulas para o coach (pensada para o celular): mostra só nomes e planos. */
export default async function CoachAulas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; data?: string; abrir?: string; aviso?: string; cs?: string }> }) {
  await requireCoach();
  const sp = await searchParams;
  const now = bookingClock();
  const simulated = simulatedLabel();
  const closures = await repo().listClosures();
  // das configurações, só as vagas vão para a tela
  const { classCapacity: capacity } = await repo().getSettings();
  const previous = previousClassDay(now.date, closures);
  // qualquer outra data na URL cai em hoje
  const date = sp.data === previous ? previous : now.date;
  const dayName = (iso: string) => SCHEDULE.days[weekdayIndex(iso)] ?? "Dom";
  const tab = (iso: string, label: string) => (
    <Link href={iso === now.date ? "/coach" : `/coach?data=${iso}`} aria-current={date === iso ? "page" : undefined}
      className={`btn ${date === iso ? "btn-olive" : "btn-ghost"} btn-sm max-md:min-h-11`}>{label}</Link>
  );
  const title = (
    <PageTitle title="Aulas" sub={`${dayName(date)}, ${formatBR(date)} · vagas por aula: ${capacity}${simulated ? ` · ${simulated}` : ""}`}
      actions={<>{tab(now.date, "Hoje")}{tab(previous, `${dayName(previous)} ${formatBR(previous).slice(0, 5)}`)}</>} />
  );

  if (!(await bookingAvailable()))
    return (
      <>
        {title}
        <p role="status" className="card p-6 text-sm">O check-in de aulas está indisponível agora. Fale com o admin.</p>
      </>
    );

  const r = repo();
  const [reservations, students] = await Promise.all([r.listReservations({ from: date, to: date }), r.listStudents()]);
  // só nome e plano saem daqui para a tela
  const byId = new Map(students.map((s) => [s.id, { name: s.name, plan: s.planId }]));
  const enrolled = students.filter((s) => s.entryDate).sort((a, b) => a.name.localeCompare(b.name));
  const classes = classesOn(date);

  const hidden = (id: string, acao: string) => (
    <><input type="hidden" name="reserva" value={id} /><input type="hidden" name="acao" value={acao} /></>
  );
  const button = (label: string, notStarted: boolean, primary = false) => (
    <button className={`btn ${primary ? "btn-olive" : "btn-ghost"} btn-sm min-h-11`} disabled={notStarted} title={notStarted ? "Só a partir do início da aula" : undefined}>{label}</button>
  );

  return (
    <>
      {title}
      <Flash ok={sp.ok} erro={sp.erro} />
      {classes.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Não há aulas neste dia.</p>
      ) : (
        <ul className="space-y-3">
          {classes.map((cls) => {
            const list = reservations.filter((x) => x.classTime === cls.time);
            const active = list.filter(occupiesSeat);
            const seats = seatsTaken(reservations, cls.date, cls.time);
            const started = canMarkAbsent(now, cls.date, cls.time);
            const full = seats >= capacity;
            const missing = awaitingAttendance(list).length;
            const closed = closureFor(closures, cls.date, cls.time);
            const warn = !closed && sp.aviso && sp.abrir === cls.time;
            return (
              <li key={cls.time}>
                <details className="card" open={sp.abrir === cls.time}>
                  <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 p-4">
                    <span className="flex items-baseline gap-3">
                      <span className="h-display text-3xl leading-none">{cls.time}</span>
                      <span className="text-sm font-semibold">{cls.modality}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      {started && missing > 0 && <span className="badge b-soon">{missing === 1 ? "falta confirmar 1" : `faltam confirmar ${missing}`}</span>}
                      {closed
                        ? <span className="badge b-inactive">Fechada</span>
                        : <span className={`badge ${full ? "b-overdue" : "b-ok"}`}>{seats} de {capacity}{full ? " · cheia" : ""}</span>}
                    </span>
                  </summary>
                  <div className="border-t border-line p-4">
                    {closed && <p className="b-inactive mb-3 break-words rounded-md p-3 text-sm">Aula fechada: {closed.message}</p>}
                    {active.length === 0 ? (
                      <p className="text-sm text-muted">Nenhum check-in.</p>
                    ) : (
                      <>
                        {started && missing > 0 && (
                          <form action={confirmarTodos} className="mb-3 flex flex-wrap items-center gap-3 border-b border-line pb-3">
                            <input type="hidden" name="data" value={date} /><input type="hidden" name="hora" value={cls.time} />
                            <button className="btn btn-olive btn-sm min-h-11">Confirmar todos ({missing})</button>
                            <span className="text-xs text-muted">Quem está com falta fica de fora.</span>
                          </form>
                        )}
                        <ul>
                          {active.map((x) => {
                            const student = x.studentId ? byId.get(x.studentId) : undefined;
                            return (
                              <li key={x.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-line py-4 first:pt-0">
                                <div className="min-w-0 break-words">
                                  <p className="text-sm font-semibold">
                                    {x.studentId ? (student?.name ?? "—") : <>{x.guestName} <span className="badge b-pre">visitante</span></>}
                                  </p>
                                  {student && <p className="text-xs text-muted">{student.plan}</p>}
                                  {x.status === "reservado"
                                    ? isAttended(x) && <span className="badge b-ok mt-1">Presença confirmada</span>
                                    : <span className={`badge mt-1 ${x.status === "faltou" ? "b-overdue" : "b-pre"}`}>{STATUS_LABEL[x.status]}</span>}
                                </div>
                                <div className="flex flex-wrap justify-end gap-3">
                                  {x.status === "reservado" && (
                                    <>
                                      <form action={presenca}>
                                        {hidden(x.id, isAttended(x) ? "desfazer" : "confirmar")}
                                        {isAttended(x) ? button("Desfazer presença", false) : button("Presente", !started, true)}
                                      </form>
                                      <form action={falta}>{hidden(x.id, "faltou")}{button("Faltou", !started)}</form>
                                    </>
                                  )}
                                  {x.status === "faltou" && <form action={falta}>{hidden(x.id, "presente")}{button("Desmarcar falta", false)}</form>}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                        <p className="mt-3 text-xs text-muted">Abonar falta e remover check-in são só com o admin.</p>
                      </>
                    )}

                    {warn && (
                      <div role="alert" className="b-soon mt-4 rounded-md p-3 text-sm">
                        <p className="break-words font-semibold">{(sp.cs && byId.get(sp.cs)?.name) || "Aluno"} não foi incluído: {sp.aviso}</p>
                        <p className="mt-1">Só o admin pode incluir mesmo assim. Fale com o admin.</p>
                        <Link href={`/coach?data=${date}&abrir=${encodeURIComponent(cls.time)}`} replace scroll={false} className="btn btn-ghost btn-sm mt-2 min-h-11">Fechar aviso</Link>
                      </div>
                    )}

                    {!closed && <form action={incluir} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                      <input type="hidden" name="data" value={date} /><input type="hidden" name="hora" value={cls.time} />
                      <div>
                        <label className="label" htmlFor={`aluno-${cls.time}`}>Aluno cadastrado</label>
                        <select id={`aluno-${cls.time}`} name="aluno" className="input" defaultValue="">
                          <option value="">— ou informe um visitante —</option>
                          {enrolled.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.planId})</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="label" htmlFor={`visit-${cls.time}`}>Visitante / aula experimental</label>
                        <input id={`visit-${cls.time}`} name="visitante" className="input" maxLength={80} placeholder="Só o nome" />
                      </div>
                      <button className="btn btn-olive min-h-11" disabled={full} title={full ? "Turma cheia" : undefined}>{full ? "Turma cheia" : "Incluir"}</button>
                    </form>}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
