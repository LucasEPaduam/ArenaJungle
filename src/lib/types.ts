export const PAYMENT_METHODS = ["PIX", "DINHEIRO", "CRÉDITO", "DÉBITO", "TRANSFERÊNCIA", "OUTRO"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CHANNELS = ["VENDA DIRETA", "PANFLETO", "REDES SOCIAIS", "INDICAÇÃO", "TRÁFEGO PAGO", "OUTRO"] as const;
export type Channel = (typeof CHANNELS)[number];

export const GOALS = [
  "Emagrecimento",
  "Ganho de massa muscular",
  "Condicionamento físico",
  "Saúde e qualidade de vida",
  "Performance e competição",
  "Reabilitação / retorno ao esporte",
  "Outro",
] as const;

export const EXPERIENCES = [
  "Nunca treinei",
  "Iniciante (menos de 6 meses)",
  "Intermediário (6 meses a 2 anos)",
  "Experiente (mais de 2 anos)",
] as const;

/** Ids dos planos "especiais" tratados por regra (menor de idade / lesão). */
export const KIDS_PLAN = "KIDS";
export const ADAPT_PLAN = "ADAPT+";

export interface Plan {
  id: string; // = nome do plano (ex.: "MENSAL 3X")
  frequency: string;
  cycleMonths: number;
  /** meses de fidelidade (6 nos semestrais). > 0 exige ciência e leva o aviso do desconto às cobranças */
  loyaltyMonths: number;
  monthlyValue: number;
  description: string;
  sortOrder: number;
}

/** "semestral" é o aviso acrescentado às cobranças de quem tem plano com fidelidade. */
export type MessageKey = "lembrete" | "vencimentoPix" | "vencimentoRecepcao" | "regularize" | "reativacao" | "semestral";

export interface Settings {
  enrollmentFee: number;
  reminderDays: number;
  regularizeAfterDays: number;
  inactivateAfterDays: number;
  advanceToleranceDays: number;
  /** Janela (dias) em que um novo pagamento é tratado como correção do anterior. */
  correctionWindowDays: number;
  pixKey: string;
  pixQrUrl: string;
  /** pagar um aluno aplica o pagamento aos demais do mesmo pagador que vencem junto */
  familyPayment: boolean;
  /** com quantos dias de antecedência o aluno vê o aviso de fechamento (0 = sem aviso antecipado) */
  closureNoticeDays: number;
  /** vagas por aula (vale também para o admin); quem já fez check-in continua na aula se o número baixar */
  classCapacity: number;
  /** taxa da maquininha em % por forma de pagamento (só para estimar o líquido em Entradas; não é gravada no pagamento) */
  paymentFees: Record<PaymentMethod, number>;
  messages: Record<MessageKey, string>;
}

export interface Student {
  id: string;
  name: string;
  whatsapp: string; // formatado: +55 (92) 98156-2927
  email: string;
  entryDate: string | null; // ISO yyyy-mm-dd
  lastPaymentDate: string | null;
  paymentMethod: PaymentMethod | null;
  planId: string;
  channel: Channel;
  notes: string;
  registeredAt: string | null; // ISO datetime do envio da ficha
  /** quem paga por este aluno; null = ele mesmo */
  payerId: string | null;
  /** quando a regra do desconto do plano semestral foi aceita (evidência) */
  loyaltyAckAt: string | null;
  goal: string;
  experience: string;
  health: string; // dado sensível
  emergencyName: string;
  emergencyPhone: string;
  imageConsent: boolean | null;
}

/** Dados sensíveis: acesso restrito (admin + o próprio aluno). */
export interface StudentPrivate {
  studentId: string;
  cpf: string;
  birthDate: string | null;
  address: string;
}

/** Quem paga por um ou mais alunos. O WhatsApp é a chave de agrupamento da cobrança. */
export interface Payer {
  id: string;
  name: string;
  whatsapp: string;
  email: string;
  createdAt: string;
}

/** Dados sensíveis do pagador que NÃO treina. */
export interface PayerPrivate {
  payerId: string;
  cpf: string;
  birthDate: string | null;
  address: string;
}

export interface Payment {
  id: string;
  studentId: string;
  date: string;
  method: PaymentMethod;
  planId: string;
  planValue: number;
  enrollmentFee: number;
  total: number;
  month: string; // "jan/26"
  createdAt: string;
}

export type RegistrationStatus = "OK" | "DUPLICADO" | "ERRO";
export interface RegistrationLog {
  id: string;
  createdAt: string;
  status: RegistrationStatus;
  studentId: string | null;
  name: string;
  whatsapp: string;
  note: string;
}

export interface PlanChangeRequest {
  id: string;
  studentId: string;
  requestedPlanId: string;
  reason: string;
  status: "PENDENTE" | "APROVADO" | "RECUSADO";
  createdAt: string;
}

export type PrivacyKind = "ACESSO" | "CORREÇÃO" | "EXCLUSÃO" | "RETIRAR IMAGEM";
export interface PrivacyRequest {
  id: string;
  studentId: string;
  kind: PrivacyKind;
  message: string;
  status: "PENDENTE" | "ATENDIDO";
  createdAt: string;
}

/** Box fechado: um dia ou período, o dia inteiro ou só algumas aulas. */
export interface Closure {
  id: string;
  startDate: string; // yyyy-mm-dd
  endDate: string; // yyyy-mm-dd (igual ao início quando é um dia só)
  /** horários fechados (HH:MM); null = dia inteiro */
  times: string[] | null;
  message: string;
  createdAt: string;
}

/** Professor que cuida só das presenças (não treina como aluno). */
export interface Coach {
  id: string;
  name: string;
  /** sempre em minúsculas */
  email: string;
  createdAt: string;
}

/** Álbum da galeria. Rascunho = published false. */
export interface Album {
  id: string;
  name: string;
  date: string; // yyyy-mm-dd (data do evento)
  published: boolean;
  /** foto escolhida como capa; nulo = a primeira */
  coverId: string | null;
  createdAt: string;
}

export interface Photo {
  id: string;
  albumId: string;
  /** endereços para <img>: a foto (até 1600 px) e a miniatura (até 500 px) */
  url: string;
  thumbUrl: string;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}
