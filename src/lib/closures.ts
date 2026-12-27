/**
 * Regras dos FECHAMENTOS do box. Funções PURAS: recebem os fechamentos + "agora" e devolvem decisões.
 */
import { CLOSURE_MAX_DAYS, CLOSURE_MESSAGE_MAX } from "../config/booking";
import { SCHEDULE } from "../config/site";
import { classesOn, hasStarted, weekdayIndex, type ClassSlot, type Clock } from "./booking";
import { addDays, diffDays, formatBR, isValidISO } from "./dates";
import type { Closure } from "./types";

export type ClosureInput = Pick<Closure, "startDate" | "endDate" | "times" | "message">;

/** Fechamento que atinge esta aula, ou undefined. */
export const closureFor = (closures: Closure[], date: string, time: string) =>
  closures.find((c) => date >= c.startDate && date <= c.endDate && (!c.times || c.times.includes(time)));

/** O dia tem aulas na grade e TODAS estão fechadas. */
export function isDayClosed(closures: Closure[], date: string): boolean {
  const classes = classesOn(date);
  return classes.length > 0 && classes.every((c) => closureFor(closures, date, c.time));
}

/** Fechamentos que atingem alguma aula do dia. */
export const closuresOn = (closures: Closure[], date: string) =>
  closures.filter((c) => classesOn(date).some((cls) => closureFor([c], date, cls.time)));

/** Aulas da grade que o fechamento atinge. */
export function affectedClasses({ startDate, endDate, times }: Pick<Closure, "startDate" | "endDate" | "times">): ClassSlot[] {
  const out: ClassSlot[] = [];
  for (let day = startDate; day <= endDate; day = addDays(day, 1))
    out.push(...classesOn(day).filter((c) => !times || times.includes(c.time)));
  return out;
}

/** Períodos que se cruzam e têm algum horário em comum (dia inteiro cruza com qualquer horário). */
export const overlaps = (a: Pick<Closure, "startDate" | "endDate" | "times">, b: Pick<Closure, "startDate" | "endDate" | "times">) =>
  a.startDate <= b.endDate && b.startDate <= a.endDate && (!a.times || !b.times || a.times.some((t) => b.times!.includes(t)));

const messageProblem = (message: string) =>
  !message ? "Escreva a mensagem do fechamento."
    : message.length > CLOSURE_MESSAGE_MAX ? `A mensagem pode ter até ${CLOSURE_MESSAGE_MAX} caracteres.`
      : null;
export { messageProblem as closureMessageProblem };

/** Por que este fechamento não pode ser criado, ou null se pode. */
export function closureProblem(i: ClosureInput, now: Clock, existing: Closure[]): string | null {
  if (!isValidISO(i.startDate) || !isValidISO(i.endDate)) return "Informe as datas.";
  if (i.endDate < i.startDate) return "A data final não pode ser antes da inicial.";
  if (diffDays(i.endDate, i.startDate) >= CLOSURE_MAX_DAYS) return `O período pode ter até ${CLOSURE_MAX_DAYS} dias.`;
  if (i.startDate < now.date) return "Não é possível fechar um dia que já passou.";
  if (i.times && !i.times.length) return "Escolha pelo menos uma aula.";
  if (i.times && !i.times.every((t) => SCHEDULE.slots.some((s) => s.time === t))) return "Aula inexistente.";
  const message = messageProblem(i.message);
  if (message) return message;
  const classes = affectedClasses(i);
  if (!classes.length) return "Não há aulas no período escolhido.";
  if (classes.some((c) => hasStarted(now, c.date, c.time)))
    return "Há aula que já começou. Para hoje, escolha só as aulas que ainda não começaram.";
  if (existing.some((c) => overlaps(c, i))) return "Já existe um fechamento neste período. Reabra o anterior antes.";
  return null;
}

/** Fechamentos que começam depois de hoje, dentro do prazo do aviso antecipado. */
export const upcomingClosures = (closures: Closure[], today: string, noticeDays: number) =>
  closures
    .filter((c) => c.startDate > today && c.startDate <= addDays(today, noticeDays))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

export const dayName = (iso: string) => SCHEDULE.days[weekdayIndex(iso)] ?? "Dom";
const shortDay = (iso: string) => `${dayName(iso)}, ${formatBR(iso).slice(0, 5)}`;

/** "Sex, 01/01" · "Seg, 11/01 a Sex, 15/01" · "Seg, 04/01 · aulas das 18:00 e 19:00" */
export function closureLabel(c: Pick<Closure, "startDate" | "endDate" | "times">): string {
  const days = c.startDate === c.endDate ? shortDay(c.startDate) : `${shortDay(c.startDate)} a ${shortDay(c.endDate)}`;
  if (!c.times) return days;
  const times = c.times.length === 1 ? c.times[0] : `${c.times.slice(0, -1).join(", ")} e ${c.times.at(-1)}`;
  return `${days} · ${c.times.length === 1 ? "aula das" : "aulas das"} ${times}`;
}

/** Mensagem pronta do WhatsApp para quem teve o check-in cancelado. */
export const closureNotice = (name: string, date: string, time: string, message: string) =>
  `Olá! O check-in de ${name} em ${shortDay(date)} às ${time} na Arena Jungle foi cancelado. ${message}`;
