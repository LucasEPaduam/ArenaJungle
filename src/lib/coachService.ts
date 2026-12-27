import "server-only";
import type { Reservation } from "./booking";
import { adminChange, bookingClock, confirmAllPresence, confirmPresence, reserveClass, undoPresence, type BookingOutcome } from "./bookingService";
import { coachCanChangeDate, isCoachChange } from "./coach";
import { repo } from "./repo";

/**
 * O que o coach pode fazer (só servidor). Toda função confere o dia e a permissão antes de chamar os casos de uso.
 * `actorLabel` = "coach:<id>": a auditoria não grava nome nem e-mail.
 */
export const COACH_DATE_DENIED = "O coach só altera as aulas de hoje e do último dia de aula. Fale com o admin.";
export const COACH_ADMIN_ONLY = "Só o admin pode fazer isso. Fale com o admin.";

const denied = async (date: string): Promise<BookingOutcome | null> =>
  coachCanChangeDate(bookingClock().date, date, await repo().listClosures()) ? null : { ok: false, message: COACH_DATE_DENIED };

/** Visitante, ou aluno sem nenhum aviso: o coach nunca força a inclusão. */
export async function coachInclude(i: { date: string; time: string; studentId: string | null; guestName: string; actorLabel: string }): Promise<BookingOutcome> {
  return (await denied(i.date))
    ?? reserveClass({ actor: "admin", actorLabel: i.actorLabel, date: i.date, time: i.time, studentId: i.studentId, guestName: i.guestName, force: false });
}

export async function coachPresence(reservation: Reservation, mode: "confirmar" | "desfazer", actorLabel: string): Promise<BookingOutcome> {
  return (await denied(reservation.classDate))
    ?? (mode === "confirmar" ? confirmPresence(reservation, actorLabel) : undoPresence(reservation, actorLabel));
}

export async function coachConfirmAll(date: string, time: string, actorLabel: string): Promise<BookingOutcome> {
  return (await denied(date)) ?? confirmAllPresence(date, time, actorLabel);
}

/** Marcar ("faltou") ou desmarcar ("presente") falta. Qualquer outra mudança é recusada. */
export async function coachChange(reservation: Reservation, change: string, actorLabel: string): Promise<BookingOutcome> {
  if (!isCoachChange(change)) return { ok: false, message: COACH_ADMIN_ONLY };
  return (await denied(reservation.classDate)) ?? adminChange(reservation, change, actorLabel);
}
