import "server-only";
import { BOOKING, PLAN_BOOKING } from "../config/booking";
import {
  awaitingAttendance, canCancel, canConfirmPresence, canMarkAbsent, evaluateBooking, findClass, firstBlock, nowManaus, seatsTaken, staffMessage, weekRange, WEEKLY_EXEMPT,
  type BookFailure, type Reservation, type ReservationOrigin, type ReservationStatus,
} from "./booking";
import { appNow } from "./clock";
import { closureFor } from "./closures";
import { repo } from "./repo";
import { computeStudent } from "./rules";
import { loadBase } from "./services";

/**
 * Casos de uso da reserva de aulas (só servidor). Quem chama já validou a sessão;
 * plano, horário, vagas e status são sempre lidos aqui, nunca vindos do navegador.
 * `needsConfirm` = só o admin: há avisos que ele pode ignorar depois de confirmar.
 */
export type BookingOutcome = { ok: true; message: string } | { ok: false; message: string; needsConfirm?: boolean };

const FAILURE: Record<BookFailure, string> = {
  cheia: "Turma cheia.",
  duplicada: "Já existe um check-in para esta aula.",
  limite_diario: "O check-in deste dia já foi usado.",
  limite_semanal: "Limite da semana atingido.",
};

/** "Agora" em Manaus, pela hora do servidor (no modo demo pode ser simulada: ver clock.ts). */
export const bookingClock = () => nowManaus(appNow());

/** A tabela de reservas ainda não existe (migração 0004 não aplicada) ou o banco está fora. */
export async function bookingAvailable(): Promise<boolean> {
  try {
    const t = bookingClock().date;
    await repo().listReservations({ from: t, to: t });
    return true;
  } catch {
    return false;
  }
}

interface ReserveInput {
  actor: ReservationOrigin;
  /** quem agiu, para a auditoria (id do aluno ou e-mail do admin) */
  actorLabel: string;
  date: string;
  time: string;
  /** aluno cadastrado; sem ele, é visitante e `guestName` é obrigatório */
  studentId?: string | null;
  guestName?: string;
  /** admin confirmou ignorar limites, modalidade e plano vencido */
  force?: boolean;
}

export async function reserveClass(i: ReserveInput): Promise<BookingOutcome> {
  const r = repo();
  const now = bookingClock();
  const cls = findClass(i.date, i.time);
  if (!cls) return { ok: false, message: "Aula inexistente." };

  const studentId = i.studentId || null;
  const guest = (i.guestName ?? "").trim().slice(0, 80);
  if (!studentId && !guest) return { ok: false, message: "Escolha um aluno ou informe um visitante." };

  // box fechado vale para todos, e nenhum perfil força
  const closedBy = closureFor(await r.listClosures(), cls.date, cls.time);
  if (closedBy) return { ok: false, message: `Aula fechada: ${closedBy.message}` };

  const sameClass = await r.listReservations({ from: cls.date, to: cls.date });
  const seats = seatsTaken(sameClass, cls.date, cls.time);
  const { classCapacity: capacity } = await r.getSettings();

  let planId = "";
  let violations;
  if (studentId) {
    const { plans, settings, today } = await loadBase();
    const s = await r.getStudent(studentId);
    if (!s) return { ok: false, message: "Aluno não encontrado." };
    planId = s.planId;
    const d = computeStudent(s, plans.find((p) => p.id === s.planId), settings, today);
    const week = weekRange(cls.date);
    const own = await r.listReservations({ from: week.start, to: week.end, studentIds: [studentId] });
    violations = evaluateBooking({ now, cls, planId, member: { situation: d.situation, daysLeft: d.daysLeft }, own, seats, capacity, actor: i.actor });
  } else {
    violations = evaluateBooking({ now, cls, planId: "", member: { situation: "ATIVO", daysLeft: 0 }, own: [], seats, capacity, actor: "admin" })
      .filter((v) => !v.soft);
  }

  const hard = violations.filter((v) => !v.soft);
  if (hard.length) return { ok: false, message: firstBlock(hard)! };
  const soft = violations.filter((v) => v.soft);
  if (soft.length && !(i.actor === "admin" && i.force))
    return i.actor === "admin"
      ? { ok: false, needsConfirm: true, message: soft.map(staffMessage).join(" ") }
      : { ok: false, message: firstBlock(soft)! };

  const ignore = i.actor === "admin" && !!i.force;
  const rule = PLAN_BOOKING[planId];
  const result = await r.createReservation({
    studentId, guestName: studentId ? null : guest, classDate: cls.date, classTime: cls.time, modality: cls.modality, origin: i.actor,
    capacity,
    dailyLimit: ignore ? null : BOOKING.dailyLimit,
    weeklyLimit: ignore || !rule ? null : rule.weekly,
    weeklyExempt: WEEKLY_EXEMPT,
  });
  if (!result.ok) return { ok: false, message: FAILURE[result.code] };
  // o box pode ter fechado enquanto o check-in era gravado (book_class não conhece fechamentos)
  const late = closureFor(await r.listClosures(), cls.date, cls.time);
  if (late) {
    await r.cancelForClosure(result.reservation.id, late.id);
    return { ok: false, message: `Aula fechada: ${late.message}` };
  }
  await r.addAudit({ actor: i.actorLabel, action: "reserva.criada", detail: result.reservation.id });
  return { ok: true, message: "Check-in feito!" };
}

const CHANGED = "Este check-in já foi alterado. Atualize a página.";

/** Cancelamento pelo aluno: só enquanto o check-in da aula não fechou; não conta nos limites. */
export async function cancelReservation(reservation: Reservation, actorLabel: string): Promise<BookingOutcome> {
  if (!canCancel(bookingClock(), reservation.classDate, reservation.classTime))
    return { ok: false, message: "O check-in desta aula já fechou: só a recepção pode remover." };
  if (!(await repo().changeReservationStatus(reservation.id, ["reservado"], "cancelado"))) return { ok: false, message: CHANGED };
  await repo().addAudit({ actor: actorLabel, action: "reserva.cancelada", detail: reservation.id });
  return { ok: true, message: "Check-in cancelado." };
}

const ADMIN_CHANGES = {
  faltou: { from: ["reservado"], to: "faltou", done: "Falta marcada." },
  presente: { from: ["faltou"], to: "reservado", done: "Falta desmarcada." },
  abonar: { from: ["faltou"], to: "falta_abonada", done: "Falta abonada: não conta mais nos limites." },
  desfazer_abono: { from: ["falta_abonada"], to: "faltou", done: "Abono desfeito: a falta volta a contar." },
  remover: { from: ["reservado", "faltou", "falta_abonada"], to: "removido", done: "Check-in removido." },
} satisfies Record<string, { from: ReservationStatus[]; to: ReservationStatus; done: string }>;

export type AdminChange = keyof typeof ADMIN_CHANGES;
export const isAdminChange = (value: string): value is AdminChange => Object.hasOwn(ADMIN_CHANGES, value);

const NOT_STARTED = "Só é possível confirmar presença a partir do início da aula.";

/** Confirma a presença de um check-in (só "reservado"), a partir do início da aula; vale para aulas de dias anteriores. */
export async function confirmPresence(reservation: Reservation, actorLabel: string): Promise<BookingOutcome> {
  if (!canConfirmPresence(bookingClock(), reservation.classDate, reservation.classTime)) return { ok: false, message: NOT_STARTED };
  if (!(await repo().confirmAttendance(reservation.id, actorLabel))) return { ok: false, message: CHANGED };
  await repo().addAudit({ actor: actorLabel, action: "reserva.presenca_confirmada", detail: reservation.id });
  return { ok: true, message: "Presença confirmada." };
}

export async function undoPresence(reservation: Reservation, actorLabel: string): Promise<BookingOutcome> {
  if (!(await repo().undoAttendance(reservation.id))) return { ok: false, message: CHANGED };
  await repo().addAudit({ actor: actorLabel, action: "reserva.presenca_desfeita", detail: reservation.id });
  return { ok: true, message: "Presença desfeita." };
}

/** Confirma todos os "reservado" da aula que ainda faltam; quem está com falta (ou abonada) fica de fora. */
export async function confirmAllPresence(date: string, time: string, actorLabel: string): Promise<BookingOutcome> {
  if (!findClass(date, time)) return { ok: false, message: "Aula inexistente." };
  if (!canConfirmPresence(bookingClock(), date, time)) return { ok: false, message: NOT_STARTED };
  const r = repo();
  const pending = awaitingAttendance((await r.listReservations({ from: date, to: date })).filter((x) => x.classTime === time));
  let done = 0;
  for (const x of pending) {
    if (!(await r.confirmAttendance(x.id, actorLabel))) continue;
    await r.addAudit({ actor: actorLabel, action: "reserva.presenca_confirmada", detail: x.id });
    done++;
  }
  if (!done) return { ok: false, message: "Não há check-ins para confirmar nesta aula." };
  return { ok: true, message: done === 1 ? "1 presença confirmada." : `${done} presenças confirmadas.` };
}

/** Ações do admin sobre um check-in. */
export async function adminChange(reservation: Reservation, change: AdminChange, actorLabel: string): Promise<BookingOutcome> {
  const r = repo();
  if (change === "faltou" && !canMarkAbsent(bookingClock(), reservation.classDate, reservation.classTime))
    return { ok: false, message: "Só é possível marcar falta a partir do início da aula." };
  const { from, to, done } = ADMIN_CHANGES[change];
  if (!(await r.changeReservationStatus(reservation.id, from, to))) return { ok: false, message: CHANGED };
  await r.addAudit({ actor: actorLabel, action: `reserva.${change}`, detail: reservation.id });
  return { ok: true, message: done };
}
