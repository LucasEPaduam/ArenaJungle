import Link from "next/link";
import { CloseDetailsButton } from "@/components/CloseDetailsButton";
import { Flash, PageTitle } from "@/components/ui";
import { BOOKING } from "@/config/booking";
import { SCHEDULE } from "@/config/site";
import { awaitingAttendance, canMarkAbsent, classesOn, isAttended, occupiesSeat, seatsTaken, STATUS_LABEL, weekdayIndex } from "@/lib/booking";
import { bookingAvailable, bookingClock } from "@/lib/bookingService";
import { simulatedLabel } from "@/lib/clock";
import { closureFor } from "@/lib/closures";
import { addDays, formatBR, isValidISO } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";
import { alterarReserva, confirmarTodos, incluirNaAula, presencaReserva } from "./actions";

export const metadata = { title: "Aulas" };

export default async function AdminAulas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; data?: string; abrir?: string; aviso?: string; cs?: string; cg?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const now = bookingClock();
  const simulated = simulatedLabel();
  const date = sp.data && isValidISO(sp.data) ? sp.data : now.date;
  const dayName = SCHEDULE.days[weekdayIndex(date)] ?? "Dom";
  const nav = (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`/admin/aulas?data=${addDays(date, -1)}`} className="btn btn-ghost btn-sm">← Dia anterior</Link>
      <Link href="/admin/aulas" className="btn btn-ghost btn-sm">Hoje</Link>
      <Link href={`/admin/aulas?data=${addDays(date, 1)}`} className="btn btn-ghost btn-sm">Dia seguinte →</Link>
      <form className="flex items-center gap-2">
        <input type="date" name="data" defaultValue={date} className="input !w-auto py-1.5" aria-label="Escolher a data" />
        <button className="btn btn-olive btn-sm">Ir</button>
      </form>
    </div>
  );
  const title = <PageTitle title="Aulas" sub={`${dayName}, ${formatBR(date)}${date === now.date ? " (hoje)" : ""} · vagas por aula: ${BOOKING.capacity}${simulated ? ` · ${simulated}` : ""}`} actions={nav} />;

  if (!(await bookingAvailable()))
    return (
      <>
        {title}
        <p role="status" className="card p-6 text-sm">
          O check-in de aulas está indisponível: a migração <code>0004_reservas.sql</code> ainda não foi aplicada no Supabase (ou o banco não respondeu). As demais telas continuam funcionando.
        </p>
      </>
    );

  const r = repo();
  const [reservations, students, closures] = await Promise.all([r.listReservations({ from: date, to: date }), r.listStudents(), r.listClosures()]);
  const enrolled = students.filter((s) => s.entryDate).sort((a, b) => a.name.localeCompare(b.name));
  const names = new Map(students.map((s) => [s.id, s.name]));
  const classes = classesOn(date);

  /** botão de uma ação sobre o check-in */
  const action = (id: string, acao: string, label: string, notStarted = false) => (
    <form action={alterarReserva}>
      <input type="hidden" name="data" value={date} /><input type="hidden" name="reserva" value={id} /><input type="hidden" name="acao" value={acao} />
      <button className="btn btn-ghost btn-sm max-md:min-h-11" disabled={notStarted} title={notStarted ? "Só a partir do início da aula" : undefined}>{label}</button>
    </form>
  );

  /** confirmar ou desfazer a presença de um check-in */
  const presence = (id: string, acao: "confirmar" | "desfazer", label: string, notStarted = false, primary = false) => (
    <form action={presencaReserva}>
      <input type="hidden" name="data" value={date} /><input type="hidden" name="reserva" value={id} /><input type="hidden" name="acao" value={acao} />
      <button className={`btn ${primary ? "btn-olive" : "btn-ghost"} btn-sm max-md:min-h-11`} disabled={notStarted} title={notStarted ? "Só a partir do início da aula" : undefined}>{label}</button>
    </form>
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
            const full = seats >= BOOKING.capacity;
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
                        : <span className={`badge ${full ? "b-overdue" : "b-ok"}`}>{seats} de {BOOKING.capacity}{full ? " · cheia" : ""}</span>}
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
                          <button className="btn btn-olive btn-sm max-md:min-h-11">Confirmar todos ({missing})</button>
                          <span className="text-xs text-muted">Quem está com falta fica de fora.</span>
                        </form>
                      )}
                      <ul>
                        {active.map((x) => (
                          <li key={x.id} className="flex flex-wrap items-start justify-between gap-2 border-b border-line py-3 first:pt-0 max-md:gap-3 max-md:py-4">
                            <div className="min-w-0 break-words">
                              <p className="text-sm font-semibold">
                                {x.studentId ? (names.get(x.studentId) ?? "—") : <>{x.guestName} <span className="badge b-pre">visitante</span></>}
                              </p>
                              {x.status === "reservado"
                                ? (
                                  <>
                                    <p className="text-xs text-muted">{STATUS_LABEL[x.status]} · {x.origin === "admin" ? "pela equipe" : "pelo aluno"}</p>
                                    {isAttended(x) && <span className="badge b-ok mt-1">Presença confirmada</span>}
                                  </>
                                )
                                : <span className={`badge mt-1 ${x.status === "faltou" ? "b-overdue" : "b-pre"}`}>{STATUS_LABEL[x.status]}</span>}
                            </div>
                            <div className="flex flex-wrap items-start justify-end gap-2 max-md:gap-3">
                              {x.status === "reservado" && (isAttended(x)
                                ? presence(x.id, "desfazer", "Desfazer presença")
                                : presence(x.id, "confirmar", "Presente", !started, true))}
                              {x.status === "reservado" && action(x.id, "faltou", "Faltou", !started)}
                              {x.status === "faltou" && (
                                <>
                                  {action(x.id, "presente", "Desmarcar falta")}
                                  <details>
                                    <summary className="btn btn-ghost btn-sm max-md:min-h-11 cursor-pointer list-none">Abonar falta</summary>
                                    <form action={alterarReserva} className="b-soon mt-2 max-w-[16rem] rounded-md p-3 text-left text-xs">
                                      <input type="hidden" name="data" value={date} /><input type="hidden" name="reserva" value={x.id} />
                                      <input type="hidden" name="acao" value="abonar" /><input type="hidden" name="confirmar" value="1" />
                                      <p>A falta continua registrada, mas deixa de contar nos limites. Confirmar?</p>
                                      <div className="mt-2 flex flex-wrap gap-3">
                                        <button className="btn btn-olive btn-sm max-md:min-h-11">Confirmar abono</button>
                                        <CloseDetailsButton>Cancelar</CloseDetailsButton>
                                      </div>
                                    </form>
                                  </details>
                                </>
                              )}
                              {x.status === "falta_abonada" && action(x.id, "desfazer_abono", "Desfazer abono")}
                              <details>
                                <summary className="btn btn-ghost btn-sm max-md:min-h-11 cursor-pointer list-none">Remover check-in</summary>
                                <form action={alterarReserva} className="b-soon mt-2 max-w-[16rem] rounded-md p-3 text-left text-xs">
                                  <input type="hidden" name="data" value={date} /><input type="hidden" name="reserva" value={x.id} />
                                  <input type="hidden" name="acao" value="remover" /><input type="hidden" name="confirmar" value="1" />
                                  <p className="break-words">Remover o check-in de <strong>{x.studentId ? (names.get(x.studentId) ?? "—") : x.guestName}</strong>?</p>
                                  <div className="mt-2 flex flex-wrap gap-3">
                                    <button className="btn btn-danger btn-sm max-md:min-h-11">Sim, remover</button>
                                    <CloseDetailsButton>Cancelar</CloseDetailsButton>
                                  </div>
                                </form>
                              </details>
                            </div>
                          </li>
                        ))}
                      </ul>
                      </>
                    )}
                    {list.some((x) => x.status === "cancelado" && !x.closureId) && (
                      <p className="mt-3 text-xs text-muted">Check-ins cancelados pelo aluno: {list.filter((x) => x.status === "cancelado" && !x.closureId).length}.</p>
                    )}

                    {warn && (
                      <div role="alert" className="b-soon mt-4 rounded-md p-3 text-sm">
                        <p className="break-words font-semibold">Atenção, {(sp.cs && names.get(sp.cs)) || sp.cg}: {sp.aviso}</p>
                        <p className="mt-1">Você pode incluir mesmo assim. Vagas e check-ins duplicados continuam sendo respeitados.</p>
                        <div className="mt-2 flex flex-wrap gap-3">
                          <form action={incluirNaAula}>
                            <input type="hidden" name="data" value={date} /><input type="hidden" name="hora" value={cls.time} /><input type="hidden" name="forcar" value="1" />
                            <input type="hidden" name="aluno" value={sp.cs ?? ""} /><input type="hidden" name="visitante" value={sp.cg ?? ""} />
                            <button className="btn btn-danger btn-sm max-md:min-h-11">Incluir mesmo assim</button>
                          </form>
                          {/* volta ao endereço sem o aviso */}
                          <Link href={`/admin/aulas?data=${date}&abrir=${encodeURIComponent(cls.time)}`} replace scroll={false} className="btn btn-ghost btn-sm max-md:min-h-11">Cancelar</Link>
                        </div>
                      </div>
                    )}

                    {!closed && <form action={incluirNaAula} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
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
                      <button className="btn btn-olive" disabled={full} title={full ? "Turma cheia" : undefined}>{full ? "Turma cheia" : "Incluir"}</button>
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
