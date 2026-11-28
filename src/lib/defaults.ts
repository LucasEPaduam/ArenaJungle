import type { Plan, Settings } from "./types";

/** Valores iniciais (vêm do documento de requisitos). Tudo editável em Admin › Configurações. */
export const DEFAULT_PLANS: Plan[] = [
  { id: "MENSAL 3X", frequency: "3x por semana", cycleMonths: 1, monthlyValue: 199.9, description: "Treino em grupo, 3x por semana.", sortOrder: 1 },
  { id: "MENSAL 5X", frequency: "5x por semana", cycleMonths: 1, monthlyValue: 229.9, description: "Treino em grupo, 5x por semana.", sortOrder: 2 },
  { id: "SEMESTRAL 3X", frequency: "3x por semana", cycleMonths: 6, monthlyValue: 189.9, description: "3x por semana com 6 meses de compromisso.", sortOrder: 3 },
  { id: "SEMESTRAL 5X", frequency: "5x por semana", cycleMonths: 6, monthlyValue: 209.9, description: "5x por semana com 6 meses de compromisso.", sortOrder: 4 },
  { id: "KIDS", frequency: "2x (ter e qui), menores de 18", cycleMonths: 1, monthlyValue: 209.9, description: "Turma para menores de 18 anos.", sortOrder: 5 },
  { id: "ADAPT+", frequency: "2x (seg e qua)", cycleMonths: 1, monthlyValue: 209.9, description: "Para quem tem dificuldade ou lesão.", sortOrder: 6 },
];

export const DEFAULT_SETTINGS: Settings = {
  enrollmentFee: 30,
  reminderDays: 3,
  regularizeAfterDays: 2,
  inactivateAfterDays: 5,
  advanceToleranceDays: 10,
  correctionWindowDays: 15,
  pixKey: "",
  pixQrUrl: "",
  messages: {
    lembrete: "Olá, {NOME}! 💪 Passando para lembrar que sua mensalidade na Arena Jungle ({VALOR}) vence em {VENC}. Qualquer dúvida, estamos aqui!",
    vencimentoPix: "Oi, {NOME}! Sua mensalidade de {VALOR} vence em {VENC}. Pague por Pix: {PIX} {QR}",
    vencimentoRecepcao: "Oi, {NOME}! Sua mensalidade de {VALOR} vence em {VENC}. Você pode acertar direto na recepção. Te esperamos no treino!",
    regularize: "Oi, {NOME}! Regularize seu plano para continuar evoluindo. Valor: {VALOR}. Pix: {PIX} {QR}",
    reativacao: "Oi, {NOME}! Sentimos sua falta na Arena Jungle. Vamos voltar a treinar? Fale com a gente e reative seu plano!",
  },
};
