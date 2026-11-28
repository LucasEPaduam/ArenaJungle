export const PAYMENT_METHODS = ["PIX", "DINHEIRO", "CRÉDITO", "DÉBITO", "TRANSFERÊNCIA", "OUTRO"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const CHANNELS = ["VENDA DIRETA", "PANFLETO", "REDES SOCIAIS", "INDICAÇÃO", "TRÁFEGO PAGO", "OUTRO"] as const;
export type Channel = (typeof CHANNELS)[number];

export const GOALS = [
  "Emagrecimento",
  "Ganho de massa muscular",
  "Condicionamento físico",
  "Saúde e qualidade de vida",
  "Performance / competição",
  "Outro",
] as const;

export const EXPERIENCES = [
  "Nunca treinei",
  "Iniciante (menos de 6 meses)",
  "Intermediário (6 meses a 2 anos)",
  "Avançado (mais de 2 anos)",
] as const;

/** Ids dos planos "especiais" tratados por regra (menor de idade / lesão). */
export const KIDS_PLAN = "KIDS";
export const ADAPT_PLAN = "ADAPT+";

export interface Plan {
  id: string; // = nome do plano (ex.: "MENSAL 3X")
  frequency: string;
  cycleMonths: number;
  monthlyValue: number;
  description: string;
  sortOrder: number;
}

export type MessageKey = "lembrete" | "vencimentoPix" | "vencimentoRecepcao" | "regularize" | "reativacao";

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
  instagram: string;
  tiktok: string;
  goal: string;
  experience: string;
  health: string; // dado sensível
  emergencyName: string;
  emergencyPhone: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  imageConsent: boolean | null;
}

/** Dados sensíveis: acesso restrito (admin + o próprio aluno). */
export interface StudentPrivate {
  studentId: string;
  cpf: string;
  birthDate: string | null;
  address: string;
  guardianCpf: string;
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

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  detail: string;
}
