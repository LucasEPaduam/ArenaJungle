import type { Plan, Settings } from "./types";

/** Valores iniciais (vêm do documento de requisitos). Tudo editável em Admin › Configurações. */
export const DEFAULT_PLANS: Plan[] = [
  { id: "MENSAL 3X", frequency: "3x por semana", cycleMonths: 1, loyaltyMonths: 0, monthlyValue: 199.9, description: "Treino em grupo, 3x por semana.", sortOrder: 1 },
  { id: "MENSAL 5X", frequency: "5x por semana", cycleMonths: 1, loyaltyMonths: 0, monthlyValue: 229.9, description: "Treino em grupo, 5x por semana.", sortOrder: 2 },
  { id: "SEMESTRAL 3X", frequency: "3x por semana", cycleMonths: 1, loyaltyMonths: 6, monthlyValue: 189.9, description: "3x por semana com desconto de fidelidade (6 meses), cobrado mês a mês.", sortOrder: 3 },
  { id: "SEMESTRAL 5X", frequency: "5x por semana", cycleMonths: 1, loyaltyMonths: 6, monthlyValue: 209.9, description: "5x por semana com desconto de fidelidade (6 meses), cobrado mês a mês.", sortOrder: 4 },
  { id: "KIDS", frequency: "2x (ter e qui), menores de 18", cycleMonths: 1, loyaltyMonths: 0, monthlyValue: 209.9, description: "Turma para menores de 18 anos.", sortOrder: 5 },
  { id: "ADAPT+", frequency: "2x (seg e qua)", cycleMonths: 1, loyaltyMonths: 0, monthlyValue: 209.9, description: "Para quem tem dificuldade ou lesão.", sortOrder: 6 },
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
  familyPayment: true,
  closureNoticeDays: 7,
  classCapacity: 12,
  paymentFees: { PIX: 0, DINHEIRO: 0, "CRÉDITO": 0, "DÉBITO": 0, "TRANSFERÊNCIA": 0, OUTRO: 0 },
  // textos da aba MENSAGEM da planilha v6 (iguais aos do supabase/migrations/0002_init.sql)
  messages: {
    lembrete: "Olá, {NOME}! 🌿 Passando para lembrar que o vencimento {PLANO} na Arena Jungle é em {DIAS} dia(s), no dia {VENC}. Valor: R$ {VALOR}. Qualquer dúvida, estamos por aqui! 💪{SEMESTRAL}",
    vencimentoPix: "Olá, {NOME}! 💪 O vencimento {PLANO} na Arena Jungle é {VENC} (R$ {VALOR}). Pague pelo Pix:\nQR Code: {QR}\nChave Pix: {PIX}\nDepois é só nos enviar o comprovante. Obrigado! 🌿{SEMESTRAL}",
    vencimentoRecepcao: "Olá, {NOME}! 💪 O vencimento {PLANO} na Arena Jungle é {VENC} (R$ {VALOR}). Para pagar no cartão ou em dinheiro, é só passar na recepção. Esperamos você! 🌿{SEMESTRAL}",
    regularize: "Olá, {NOME}! Regularize seu plano para continuar evoluindo 🚀 Vencimento {PLANO}: {VENC} (R$ {VALOR}).\nPix: {PIX}\nQR Code: {QR}\nSe já pagou, desconsidere e nos envie o comprovante. 💚{SEMESTRAL}",
    reativacao: "Olá, {NOME}! Sentimos a falta de {QUEM} na Arena Jungle 🌿 Que tal voltar a treinar com a gente? Fale conosco para reativar o plano. 💪",
    semestral: "ℹ️ Plano semestral: existe um desconto para quem assina o plano semestral. Se a pessoa deixar de pagar ou desistir, será necessário ressarcir o desconto e pagar proporcionalmente o tempo utilizado com o valor cheio.",
  },
};
