/**
 * Configuração da RESERVA DE AULAS (check-in): tudo o que o time pode querer ajustar fica aqui.
 * As regras em src/lib/booking.ts leem estes valores; o banco recebe os limites do servidor.
 */
import type { SlotCode } from "./site"; // só tipo: sem ciclo em tempo de execução

type ModalityCode = Exclude<SlotCode, 0>;

export const BOOKING = {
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

/** Faixa aceita em Admin › Configurações para as vagas por aula. O valor em si fica nas configurações (classCapacity). */
export const CLASS_CAPACITY = { min: 1, max: 30 } as const;

/** Textos prontos da tela Fechamentos: preenchem a mensagem, que o admin pode editar. */
export const CLOSURE_PRESETS: { label: string; text: string }[] = [
  { label: "Feriado", text: "Feriado: o box estará fechado. Bom descanso e até a volta!" },
  { label: "Recesso", text: "Recesso do box: estamos recarregando as energias. Voltamos em breve!" },
  { label: "Manutenção", text: "Manutenção no box: estamos cuidando da nossa selva. Já já voltamos!" },
];
export const CLOSURE_MESSAGE_MAX = 200;
/** maior período de um fechamento, em dias */
export const CLOSURE_MAX_DAYS = 92;

/** A contagem de treinos começa nestes dias; nada anterior conta. O modo demo começa antes, para testar sem simular datas. */
export const TRAINING_COUNT_START = { supabase: "2027-01-01", demo: "2026-01-01" } as const;

/** Filtros do ranking, pelo plano atual (Mensal e Semestral juntos). "geral" = todos. */
export const RANKING_FILTERS = [
  { key: "geral", label: "Geral", plans: null },
  { key: "3x", label: "3X", plans: ["MENSAL 3X", "SEMESTRAL 3X"] },
  { key: "5x", label: "5X", plans: ["MENSAL 5X", "SEMESTRAL 5X"] },
  { key: "kids", label: "Kids", plans: ["KIDS"] },
  { key: "adapt", label: "Adapt+", plans: ["ADAPT+"] },
] as const;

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
