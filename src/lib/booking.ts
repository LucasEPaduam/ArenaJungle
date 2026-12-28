/**
 * Regras da RESERVA DE AULAS. Funções PURAS: recebem dados + "agora" e devolvem decisões.
 * Sem banco e sem I/O. Janela e limites vêm de src/config/booking.ts; as vagas por aula, das configurações do admin.
 * A hora válida é sempre a do servidor, no fuso de Manaus (ver nowManaus).
 */
import { BOOKING, CLASS_CAPACITY, MODALITY_NAME, PLAN_BOOKING, RANKING_FILTERS, TRAINING_COUNT_START } from "../config/booking";
import { SCHEDULE, type SlotCode } from "../config/site";
import { addDays, addMonths, diffDays, monthKey, TZ } from "./dates";
import type { Situation } from "./rules";

/* ---------- tipos ---------- */

export type ReservationStatus = "reservado" | "faltou" | "falta_abonada" | "cancelado" | "removido";
export type ReservationOrigin = "aluno" | "admin";

export interface Reservation {
  id: string;
  /** null = visitante / aula experimental (só o nome) */
  studentId: string | null;
  guestName: string | null;
  classDate: string; // yyyy-mm-dd
  classTime: string; // HH:MM
  modality: string;
  status: ReservationStatus;
  origin: ReservationOrigin;
  createdAt: string;
  updatedAt: string;
  /** presença confirmada pela equipe (só com status "reservado"); ausente/nulo = não confirmada */
  attendedAt?: string | null;
  attendedBy?: string | null;
  /** cancelado porque o box fechou (id do fechamento; fica mesmo depois de reaberto) */
  closureId?: string | null;
}

export interface ClassSlot {
  date: string;
  time: string;
  code: Exclude<SlotCode, 0>;
  modality: string;
  /** minutos desde 00:00 */
  startMin: number;
}

/** Pedido de criação, já com os números decididos pelo servidor (limites nulos = admin confirmou ignorá-los). */
export interface BookRequest {
  studentId: string | null;
  guestName: string | null;
  classDate: string;
  classTime: string;
  modality: string;
  origin: ReservationOrigin;
  capacity: number;
  dailyLimit: number | null;
  weeklyLimit: number | null;
  /** modalidades que não contam no limite semanal nem são barradas por ele */
  weeklyExempt: string[];
}
export type BookFailure = "cheia" | "duplicada" | "limite_diario" | "limite_semanal";
export type BookResult = { ok: true; reservation: Reservation } | { ok: false; code: BookFailure };

/** Check-in que ocupa uma vaga (quem faltou também ocupou, com a falta abonada ou não). */
export const OCCUPIES_SEAT: readonly ReservationStatus[] = ["reservado", "faltou", "falta_abonada"];
/** Check-in que conta como aula usada nos limites diário e semanal (falta conta; abonada não). */
export const COUNTS_AS_USED: readonly ReservationStatus[] = ["reservado", "faltou"];

/** Nomes das modalidades que ficam fora do limite semanal (Jungle Aulão). */
export const WEEKLY_EXEMPT: string[] = BOOKING.weeklyExemptCodes.map((c) => MODALITY_NAME[c]);

export const occupiesSeat = (r: Pick<Reservation, "status">) => OCCUPIES_SEAT.includes(r.status);
export const countsAsUsed = (r: Pick<Reservation, "status">) => COUNTS_AS_USED.includes(r.status);

/* ---------- relógio e calendário (fuso de Manaus) ---------- */

export interface Clock {
  date: string; // yyyy-mm-dd em Manaus
  minutes: number; // minutos desde 00:00 em Manaus
}

export function nowManaus(now: Date = new Date()): Clock {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const timeToMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** 0 = segunda … 6 = domingo */
export function weekdayIndex(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Segunda a domingo da semana que contém a data. */
export function weekRange(iso: string): { start: string; end: string } {
  const start = addDays(iso, -weekdayIndex(iso));
  return { start, end: addDays(start, 6) };
}

/** Aulas do dia, geradas da grade (código 0 = sem aula; domingo não tem). */
export function classesOn(date: string): ClassSlot[] {
  const idx = weekdayIndex(date);
  if (idx >= SCHEDULE.days.length) return [];
  const out: ClassSlot[] = [];
  for (const s of SCHEDULE.slots) {
    const code = s.days[idx];
    if (!code) continue;
    out.push({ date, time: s.time, code, modality: MODALITY_NAME[code], startMin: timeToMinutes(s.time) });
  }
  return out;
}

export const findClass = (date: string, time: string) => classesOn(date).find((c) => c.time === time) ?? null;

/** Minutos até o início da aula (≤ 0 = já começou). */
export const minutesUntilStart = (now: Clock, date: string, time: string) =>
  diffDays(date, now.date) * 1440 + timeToMinutes(time) - now.minutes;

export const hasStarted = (now: Clock, date: string, time: string) => minutesUntilStart(now, date, time) <= 0;

/** O aluno só faz check-in para hoje e amanhã (windowDays). */
export const inBookingWindow = (now: Clock, date: string) => date >= now.date && date <= addDays(now.date, BOOKING.windowDays);

/** O dia já está aberto para o aluno: hoje sempre; amanhã só a partir de nextDayOpensAt. */
export const isDayOpen = (now: Clock, date: string) =>
  inBookingWindow(now, date) && (date === now.date || now.minutes >= timeToMinutes(BOOKING.nextDayOpensAt));

/** Faltando closeMinutes ou menos, o aluno não marca nem cancela. */
export const isClosed = (now: Clock, date: string, time: string) => minutesUntilStart(now, date, time) <= BOOKING.closeMinutes;

/* ---------- contagens ---------- */

export const seatsTaken = (reservations: Reservation[], date: string, time: string) =>
  reservations.filter((r) => r.classDate === date && r.classTime === time && occupiesSeat(r)).length;

/** Aulas usadas por um aluno entre duas datas (inclusive). */
export const usedBetween = (own: Reservation[], from: string, to: string) =>
  own.filter((r) => countsAsUsed(r) && r.classDate >= from && r.classDate <= to).length;

/** Aulas da semana (segunda a domingo) da data que contam no limite semanal. */
export function usedInWeek(own: Reservation[], date: string, exempt: string[] = WEEKLY_EXEMPT) {
  const { start, end } = weekRange(date);
  return usedBetween(own.filter((r) => !exempt.includes(r.modality)), start, end);
}

/** "2 de 3 aulas" da semana da data. */
export const weekUsage = (own: Reservation[], planId: string, date: string) =>
  ({ used: usedInWeek(own, date), limit: PLAN_BOOKING[planId]?.weekly ?? 0 });

/* ---------- decisão de check-in ---------- */

export type ViolationCode =
  | "plano_vencido" | "modalidade" | "janela" | "nao_abriu" | "encerrada" | "cheia" | "duplicada" | "limite_diario" | "limite_semanal";

export interface Violation {
  code: ViolationCode;
  message: string;
  /** o admin pode ignorar após confirmar; capacidade e duplicidade nunca */
  soft: boolean;
}

export interface Member {
  /** situação do aluno pela regra existente (computeStudent) */
  situation: Situation;
  daysLeft: number | null;
}

/** Ativo e com atraso dentro da tolerância do check-in. */
export const inGoodStanding = ({ situation, daysLeft }: Member) =>
  situation === "ATIVO" && daysLeft !== null && daysLeft >= -BOOKING.overdueGraceDays;

export interface BookingInput {
  now: Clock;
  cls: ClassSlot;
  planId: string;
  member: Member;
  /** check-ins do aluno que cobrem a semana da aula (qualquer status) */
  own: Reservation[];
  /** vagas já ocupadas nesta aula */
  seats: number;
  /** vagas por aula, lidas das configurações no servidor */
  capacity: number;
  actor: ReservationOrigin;
}

/** Vagas por aula digitadas pelo admin: inteiro dentro da faixa, ou null. */
export function parseCapacity(value: string): number | null {
  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  return n >= CLASS_CAPACITY.min && n <= CLASS_CAPACITY.max ? n : null;
}

export const OPENS_LATER = `O check-in de amanhã abre às ${BOOKING.nextDayOpensAt}.`;

/** Todos os motivos que impedem o check-in (vazio = pode fazer). */
export function evaluateBooking(i: BookingInput): Violation[] {
  const v: Violation[] = [];
  const { cls, own } = i;

  // regras de capacidade e duplicidade valem para todos
  if (i.seats >= i.capacity) v.push({ code: "cheia", message: "Turma cheia.", soft: false });
  if (own.some((r) => r.classDate === cls.date && r.classTime === cls.time && occupiesSeat(r)))
    v.push({ code: "duplicada", message: "Já existe um check-in para esta aula.", soft: false });

  // abertura e fechamento só valem para o aluno; o admin pode lançar em qualquer aula
  if (i.actor === "aluno") {
    if (isClosed(i.now, cls.date, cls.time)) v.push({ code: "encerrada", message: "Encerrada.", soft: false });
    else if (!inBookingWindow(i.now, cls.date)) v.push({ code: "janela", message: "Só é possível fazer check-in para hoje e amanhã.", soft: false });
    else if (!isDayOpen(i.now, cls.date)) v.push({ code: "nao_abriu", message: OPENS_LATER, soft: false });
  }

  if (!inGoodStanding(i.member))
    v.push({ code: "plano_vencido", message: "Plano vencido ou aguardando confirmação. Regularize na recepção para fazer check-in.", soft: true });

  const rule = PLAN_BOOKING[i.planId];
  if (!rule) v.push({ code: "modalidade", message: "Este plano ainda não tem check-in configurado.", soft: true });
  else if (!rule.codes.includes(cls.code)) v.push({ code: "modalidade", message: `O plano ${i.planId} não inclui ${cls.modality}.`, soft: true });

  if (usedBetween(own, cls.date, cls.date) >= BOOKING.dailyLimit)
    v.push({ code: "limite_diario", message: "O check-in deste dia já foi usado.", soft: true });
  if (rule && !WEEKLY_EXEMPT.includes(cls.modality) && usedInWeek(own, cls.date) >= rule.weekly)
    v.push({ code: "limite_semanal", message: `Limite da semana atingido (${rule.weekly} ${rule.weekly === 1 ? "aula" : "aulas"}).`, soft: true });

  return v;
}

const BLOCK_PRIORITY: ViolationCode[] = ["encerrada", "janela", "nao_abriu", "plano_vencido", "cheia", "duplicada", "limite_diario", "limite_semanal", "modalidade"];

/** Motivo mais relevante para mostrar ao aluno (texto), ou null se nada bloqueia. */
export function firstBlock(v: Violation[]): string | null {
  for (const code of BLOCK_PRIORITY) {
    const hit = v.find((x) => x.code === code);
    if (hit) return hit.message;
  }
  return null;
}

/** O mesmo motivo, escrito para a equipe (o aluno continua vendo `message`). */
export function staffMessage(v: Violation): string {
  if (v.code === "plano_vencido") return "Aluno com plano vencido ou aguardando confirmação.";
  if (v.code === "limite_diario") return "O aluno já usou o check-in deste dia.";
  if (v.code === "limite_semanal") return v.message.replace("Limite da semana atingido", "O aluno atingiu o limite da semana");
  return v.message;
}

/** Verificação feita DENTRO da transação (memória e função SQL fazem a mesma conta). */
export function atomicCheck(i: {
  seats: number; capacity: number; duplicate: boolean;
  usedDay: number; usedWeek: number; dailyLimit: number | null; weeklyLimit: number | null;
  /** a aula pedida está fora do limite semanal */
  weeklyExempt: boolean;
}): "cheia" | "duplicada" | "limite_diario" | "limite_semanal" | null {
  if (i.seats >= i.capacity) return "cheia";
  if (i.duplicate) return "duplicada";
  if (i.dailyLimit !== null && i.usedDay >= i.dailyLimit) return "limite_diario";
  if (!i.weeklyExempt && i.weeklyLimit !== null && i.usedWeek >= i.weeklyLimit) return "limite_semanal";
  return null;
}

/* ---------- cancelamento e falta ---------- */

/** O aluno cancela livremente (sem contar nos limites) enquanto o check-in da aula não fechou. */
export const canCancel = (now: Clock, date: string, time: string) => !isClosed(now, date, time);

/** "Faltou" só pode ser marcado a partir do início da aula. */
export const canMarkAbsent = (now: Clock, date: string, time: string) => hasStarted(now, date, time);

/* ---------- presença confirmada ---------- */

/** Presença confirmada = check-in "reservado" com attendedAt preenchido. */
export const isAttended = (r: Pick<Reservation, "status" | "attendedAt">) => r.status === "reservado" && !!r.attendedAt;

/** Check-ins "reservado" que ainda faltam confirmar (quem está com falta, abonada, cancelado ou removido fica de fora). */
export const awaitingAttendance = <T extends Pick<Reservation, "status" | "attendedAt">>(list: T[]) =>
  list.filter((r) => r.status === "reservado" && !r.attendedAt);

/** A presença só pode ser confirmada a partir do início da aula (aulas de dias anteriores também). */
export const canConfirmPresence = (now: Clock, date: string, time: string) => hasStarted(now, date, time);

/* ---------- treinos do mês e ranking (treino = presença confirmada; mês = "yyyy-mm" de classDate) ---------- */

export const trainingStart = (mode: "demo" | "supabase") => TRAINING_COUNT_START[mode];

export const countingStarted = (today: string, start: string) => today >= start;

export const previousMonth = (month: string) => monthKey(addMonths(`${month}-01`, -1));
export const nextMonth = (month: string) => monthKey(addMonths(`${month}-01`, 1));
export const lastDayOfMonth = (month: string) => addDays(`${nextMonth(month)}-01`, -1);

/** Mês pedido na URL; inválido, antes do início ou depois do atual cai no mês atual. */
export function countingMonth(requested: string | undefined, today: string, start: string): string {
  const current = monthKey(today);
  const valid = !!requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) && requested >= monthKey(start) && requested <= current;
  return valid ? requested : current;
}

/** Ano pedido na URL; inválido, antes do ano de início ou depois do atual cai no ano atual. */
export function countingYear(requested: string | undefined, today: string, start: string): string {
  const current = today.slice(0, 4);
  const valid = !!requested && /^\d{4}$/.test(requested) && requested >= start.slice(0, 4) && requested <= current;
  return valid ? requested : current;
}

/** Treinos de alunos cadastrados no período ("yyyy-mm" ou "yyyy"). Jungle Aulão conta; visitante não. */
export const trainingsOf = (reservations: Reservation[], period: string, start: string) =>
  reservations.filter((r) => r.studentId && isAttended(r) && r.classDate >= start && r.classDate.startsWith(`${period}-`));

/** Treinos de um aluno no período, do mais recente para o mais antigo. */
export const studentTrainings = (reservations: Reservation[], studentId: string, period: string, start: string) =>
  trainingsOf(reservations, period, start)
    .filter((r) => r.studentId === studentId)
    .sort((a, b) => `${b.classDate} ${b.classTime}`.localeCompare(`${a.classDate} ${a.classTime}`));

/** Total por mês de um aluno no ano: só meses com treino, do mais recente para o mais antigo. */
export function monthlyTotals(reservations: Reservation[], studentId: string, year: string, start: string): { month: string; total: number }[] {
  const count = new Map<string, number>();
  for (const r of studentTrainings(reservations, studentId, year, start)) count.set(monthKey(r.classDate), (count.get(monthKey(r.classDate)) ?? 0) + 1);
  return [...count].map(([month, total]) => ({ month, total }));
}

export type RankingFilter = (typeof RANKING_FILTERS)[number]["key"];
export const rankingFilter = (value: string | undefined): RankingFilter => RANKING_FILTERS.find((f) => f.key === value)?.key ?? "geral";

export interface RankingRow {
  position: number;
  id: string;
  name: string;
  total: number;
}

/** Só quem tem treino no período (mês ou ano). Empate divide a posição (1º, 1º, 3º) e fica em ordem de nome. */
export function ranking(
  students: { id: string; name: string; planId: string }[],
  reservations: Reservation[],
  period: string,
  start: string,
  filter: RankingFilter,
): RankingRow[] {
  const count = new Map<string, number>();
  for (const r of trainingsOf(reservations, period, start)) count.set(r.studentId!, (count.get(r.studentId!) ?? 0) + 1);
  const plans: readonly string[] | null = RANKING_FILTERS.find((f) => f.key === filter)!.plans;
  const sorted = students
    .filter((s) => count.has(s.id) && (!plans || plans.includes(s.planId)))
    .map((s) => ({ id: s.id, name: s.name, total: count.get(s.id)! }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"));
  return sorted.map((row) => ({ position: sorted.findIndex((x) => x.total === row.total) + 1, ...row }));
}

export const STATUS_LABEL: Record<ReservationStatus, string> = {
  reservado: "Check-in feito", faltou: "Faltou", falta_abonada: "Falta abonada", cancelado: "Cancelado", removido: "Removido",
};
