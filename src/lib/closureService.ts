import "server-only";
import type { Reservation } from "./booking";
import { bookingClock, type BookingOutcome } from "./bookingService";
import { affectedClasses, closureMessageProblem, closureProblem, type ClosureInput } from "./closures";
import { repo } from "./repo";

/** Casos de uso dos fechamentos (só servidor). Quem chama já validou que é admin. Auditoria só com ids. */

/** Check-ins que o fechamento cancelaria: "reservado" sem presença confirmada nas aulas atingidas. */
async function affectedReservations(i: ClosureInput): Promise<Reservation[]> {
  const classes = new Set(affectedClasses(i).map((c) => `${c.date} ${c.time}`));
  const list = await repo().listReservations({ from: i.startDate, to: i.endDate });
  return list.filter((x) => x.status === "reservado" && !x.attendedAt && classes.has(`${x.classDate} ${x.classTime}`));
}

/** O que aconteceria, sem gravar nada. */
export async function previewClosure(i: ClosureInput): Promise<{ problem: string } | { problem: null; reservations: Reservation[] }> {
  const problem = closureProblem(i, bookingClock(), await repo().listClosures());
  return problem ? { problem } : { problem: null, reservations: await affectedReservations(i) };
}

export async function createClosure(i: ClosureInput, actorLabel: string): Promise<BookingOutcome> {
  const r = repo();
  const problem = closureProblem(i, bookingClock(), await r.listClosures());
  if (problem) return { ok: false, message: problem };
  // primeiro fecha (ninguém mais marca), depois cancela os check-ins
  const closure = await r.createClosure(i);
  await r.addAudit({ actor: actorLabel, action: "fechamento.criado", detail: closure.id });
  let cancelled = 0;
  for (const x of await affectedReservations(i)) {
    if (!(await r.cancelForClosure(x.id, closure.id))) continue;
    await r.addAudit({ actor: actorLabel, action: "reserva.cancelada_fechamento", detail: x.id });
    cancelled++;
  }
  const done = cancelled === 0 ? "Nenhum check-in cancelado." : cancelled === 1 ? "1 check-in cancelado: avise pela lista." : `${cancelled} check-ins cancelados: avise pela lista.`;
  return { ok: true, message: `Fechamento criado. ${done}` };
}

export async function editClosureMessage(id: string, message: string, actorLabel: string): Promise<BookingOutcome> {
  const problem = closureMessageProblem(message);
  if (problem) return { ok: false, message: problem };
  const r = repo();
  if (!(await r.listClosures()).some((c) => c.id === id)) return { ok: false, message: "Fechamento não encontrado." };
  await r.updateClosureMessage(id, message);
  await r.addAudit({ actor: actorLabel, action: "fechamento.mensagem", detail: id });
  return { ok: true, message: "Mensagem atualizada." };
}

/** Reabre: as aulas voltam a aceitar check-in; os cancelados continuam cancelados. */
export async function reopenClosure(id: string, actorLabel: string): Promise<BookingOutcome> {
  const r = repo();
  if (!(await r.listClosures()).some((c) => c.id === id)) return { ok: false, message: "Fechamento não encontrado." };
  await r.deleteClosure(id);
  await r.addAudit({ actor: actorLabel, action: "fechamento.reaberto", detail: id });
  return { ok: true, message: "Reaberto. Os check-ins cancelados não voltam: cada aluno precisa marcar de novo." };
}
