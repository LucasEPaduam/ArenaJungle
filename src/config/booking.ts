/**
 * Configuração da RESERVA DE AULAS (check-in): tudo o que o time pode querer ajustar fica aqui.
 * As regras em src/lib/booking.ts leem estes valores; o banco recebe os limites do servidor.
 */
import type { SlotCode } from "./site"; // só tipo: sem ciclo em tempo de execução

type ModalityCode = Exclude<SlotCode, 0>;

export const BOOKING = {
  /** vagas por aula (vale também para o admin) */
  capacity: 12,
  /** o aluno faz check-in de hoje até hoje + N dias (1 = hoje e amanhã) */
  windowDays: 1,
  /** hora (Manaus) a partir da qual o check-in de amanhã aparece e abre */
  nextDayOpensAt: "21:00",
  /** o check-in fecha este número de minutos antes do início: depois disso o aluno não marca nem cancela */
  closeMinutes: 5,
  /** check-ins por dia por aluno */
  dailyLimit: 1,
  /** modalidades (códigos da grade) que não contam no limite semanal: Jungle Aulão */
  weeklyExemptCodes: [4] as readonly ModalityCode[],
  /** dias de atraso do plano que ainda permitem check-in (5 = bloqueia a partir do 6º); inativo é sempre bloqueado */
  overdueGraceDays: 5,
} as const;

/** Nome de cada código da grade (SCHEDULE em site.ts). 0 = sem aula. */
export const MODALITY_NAME: Record<ModalityCode, string> = {
  1: "Cross Training",
  2: "Cross Kids",
  3: "Adapt+",
  4: "Jungle Aulão",
};

/** Por plano: limite semanal (segunda a domingo) e modalidades permitidas (códigos da grade). */
export const PLAN_BOOKING: Record<string, { weekly: number; codes: readonly ModalityCode[] }> = {
  "MENSAL 3X": { weekly: 3, codes: [1, 4] },
  "SEMESTRAL 3X": { weekly: 3, codes: [1, 4] },
  "MENSAL 5X": { weekly: 5, codes: [1, 4] },
  "SEMESTRAL 5X": { weekly: 5, codes: [1, 4] },
  KIDS: { weekly: 2, codes: [2, 4] },
  "ADAPT+": { weekly: 2, codes: [3, 4] },
};
