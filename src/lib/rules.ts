/**
 * Regras de negócio da Arena Jungle (seção 3 do documento de requisitos).
 * Funções PURAS: recebem dados + "hoje" e devolvem resultados. Sem banco, sem I/O.
 */
import { addDays, addMonths, diffDays, monthLabel, monthKey, lastMonths } from "./dates";
import { ADAPT_PLAN, KIDS_PLAN } from "./types";
import type { Channel, MessageKey, Payment, PaymentMethod, Plan, Settings, Student } from "./types";
import { brl } from "./validators";

/* ---------- vencimento ---------- */

export type DueResult = { due: string | null; flag?: "pre" | "check" };

/**
 * O vencimento vem sempre da data de ENTRADA (âncora), nunca da data do pagamento.
 * - sem entrada: aguardando matrícula
 * - sem pagamento: vence na própria entrada
 * - com pagamento: primeiro vencimento da série posterior a (último pagamento + tolerância)
 * - pagamento anterior à entrada: erro (CONFERIR DATAS)
 */
export function computeDue(entry: string | null, lastPayment: string | null, cycleMonths: number, toleranceDays: number): DueResult {
  if (!entry) return { due: null, flag: "pre" };
  if (!lastPayment) return { due: entry };
  if (lastPayment < entry) return { due: null, flag: "check" };
  const limit = addDays(lastPayment, toleranceDays);
  const cycle = Math.max(1, cycleMonths);
  let k = 0;
  let due = entry;
  while (due <= limit) {
    k += cycle;
    due = addMonths(entry, k);
  }
  return { due };
}

/* ---------- situação / status ---------- */

export type Situation = "ATIVO" | "INATIVO" | "PRÉ-CADASTRO";
export type StatusKind = "ok" | "soon" | "today" | "overdue" | "inactive" | "pre" | "check";
export type MessageType = 1 | 2 | 3 | 4 | 5;

export interface Derived {
  plan: Plan | undefined;
  /** valor a cobrar no ciclo (semestral = mensal × 6) */
  value: number;
  due: string | null;
  daysLeft: number | null;
  situation: Situation;
  statusText: string;
  statusKind: StatusKind;
  paid: "PAGO" | "NÃO PAGO";
  /** mensagem de cobrança aplicável hoje (null = nenhuma) */
  message: MessageType | null;
}

export const planCharge = (p: Plan | undefined) => (p ? Math.round(p.monthlyValue * p.cycleMonths * 100) / 100 : 0);

const IN_PERSON: PaymentMethod[] = ["DINHEIRO", "CRÉDITO", "DÉBITO"];

export function computeStudent(s: Student, plan: Plan | undefined, st: Settings, today: string): Derived {
  const value = planCharge(plan);
  const { due, flag } = computeDue(s.entryDate, s.lastPaymentDate, plan?.cycleMonths ?? 1, st.advanceToleranceDays);

  if (flag === "pre")
    return { plan, value, due: null, daysLeft: null, situation: "PRÉ-CADASTRO", statusText: "⏳ AGUARDANDO MATRÍCULA", statusKind: "pre", paid: "NÃO PAGO", message: null };
  if (flag === "check")
    return { plan, value, due: null, daysLeft: null, situation: "ATIVO", statusText: "⚠ CONFERIR DATAS", statusKind: "check", paid: "NÃO PAGO", message: null };

  const daysLeft = diffDays(due!, today);
  const situation: Situation = -daysLeft > st.inactivateAfterDays ? "INATIVO" : "ATIVO";
  const paid = s.lastPaymentDate && daysLeft > 0 ? "PAGO" : "NÃO PAGO";

  let statusText: string;
  if (daysLeft === 0) statusText = "VENCE HOJE";
  else if (daysLeft > 0) statusText = `RESTAM ${daysLeft} ${daysLeft === 1 ? "DIA" : "DIAS"}`;
  else statusText = `VENCIDO HÁ ${-daysLeft} ${-daysLeft === 1 ? "DIA" : "DIAS"}`;

  let statusKind: StatusKind;
  if (situation === "INATIVO") statusKind = "inactive";
  else if (daysLeft < 0) statusKind = "overdue";
  else if (daysLeft === 0) statusKind = "today";
  else if (daysLeft <= st.reminderDays) statusKind = "soon";
  else statusKind = "ok";

  let message: MessageType | null = null;
  if (situation === "INATIVO") message = 5; // reativação: ação manual do admin
  else if (daysLeft >= 1 && daysLeft <= st.reminderDays) message = 1;
  else if (daysLeft <= 0 && -daysLeft < st.regularizeAfterDays) message = s.paymentMethod && IN_PERSON.includes(s.paymentMethod) ? 3 : 2;
  else if (daysLeft < 0 && -daysLeft >= st.regularizeAfterDays) message = 4;

  return { plan, value, due, daysLeft, situation, statusText, statusKind, paid, message };
}

/* ---------- mensagens ---------- */

export const MESSAGE_KEY: Record<MessageType, MessageKey> = {
  1: "lembrete",
  2: "vencimentoPix",
  3: "vencimentoRecepcao",
  4: "regularize",
  5: "reativacao",
};
export const MESSAGE_LABEL: Record<MessageType, string> = {
  1: "1 · Lembrete",
  2: "2 · Vencimento Pix",
  3: "3 · Vencimento recepção",
  4: "4 · Regularize",
  5: "5 · Reativação",
};

export function renderMessage(template: string, vars: { NOME: string; VALOR: string; VENC: string; DIAS: string; PIX: string; QR: string }) {
  return template.replace(/\{(NOME|VALOR|VENC|DIAS|PIX|QR)\}/g, (_, k: keyof typeof vars) => vars[k] ?? "");
}

export function buildMessage(type: MessageType, s: Student, d: Derived, st: Settings, formatDate: (iso: string | null) => string) {
  const firstName = s.name.split(" ")[0];
  return renderMessage(st.messages[MESSAGE_KEY[type]], {
    NOME: firstName,
    VALOR: brl(d.value),
    VENC: formatDate(d.due),
    DIAS: d.daysLeft === null ? "" : String(Math.abs(d.daysLeft)),
    PIX: st.pixKey || "(chave Pix a configurar)",
    QR: st.pixQrUrl || "",
  });
}

/* ---------- pagamentos ---------- */

export type PaymentDecision =
  | { action: "insert"; payment: Omit<Payment, "id" | "createdAt"> }
  | { action: "update"; id: string; patch: Pick<Payment, "date" | "method" | "planId" | "planValue" | "total" | "month"> };

/**
 * - Primeiro pagamento do aluno: inclui a taxa de matrícula (só nele).
 * - Data anterior ao último registro OU a menos de `correctionWindowDays` dele: é correção
 *   (atualiza a linha existente, não duplica).
 */
export function decidePayment(
  existing: Payment[],
  student: Pick<Student, "id">,
  plan: Plan | undefined,
  st: Settings,
  input: { date: string; method: PaymentMethod },
): PaymentDecision {
  const planValue = planCharge(plan);
  const planId = plan?.id ?? "";
  const sorted = [...existing].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const last = sorted[sorted.length - 1];
  if (last && (input.date < last.date || diffDays(input.date, last.date) < st.correctionWindowDays)) {
    return {
      action: "update",
      id: last.id,
      patch: { date: input.date, method: input.method, planId, planValue, total: Math.round((planValue + last.enrollmentFee) * 100) / 100, month: monthLabel(input.date) },
    };
  }
  const fee = existing.length === 0 ? st.enrollmentFee : 0;
  return {
    action: "insert",
    payment: {
      studentId: student.id,
      date: input.date,
      method: input.method,
      planId,
      planValue,
      enrollmentFee: fee,
      total: Math.round((planValue + fee) * 100) / 100,
      month: monthLabel(input.date),
    },
  };
}

export const latestPaymentDate = (payments: Payment[]) => payments.reduce<string | null>((m, p) => (!m || p.date > m ? p.date : m), null);

/* ---------- painel e relatórios ---------- */

export interface Row {
  student: Student;
  d: Derived;
  paymentsCount: number;
}

export function buildRows(students: Student[], payments: Payment[], plans: Plan[], st: Settings, today: string): Row[] {
  const planMap = new Map(plans.map((p) => [p.id, p]));
  const counts = new Map<string, number>();
  for (const p of payments) counts.set(p.studentId, (counts.get(p.studentId) ?? 0) + 1);
  return students.map((student) => ({ student, d: computeStudent(student, planMap.get(student.planId), st, today), paymentsCount: counts.get(student.id) ?? 0 }));
}

export function dashboard(rows: Row[], today: string) {
  const ativos = rows.filter((r) => r.d.situation === "ATIVO");
  const vencidos = rows.filter((r) => r.d.situation === "ATIVO" && r.d.daysLeft !== null && r.d.daysLeft < 0);
  const emDia = ativos.filter((r) => r.d.paid === "PAGO");
  return {
    total: rows.length,
    emDia: emDia.length,
    vencidos: vencidos.length,
    valorAReceber: vencidos.reduce((s, r) => s + r.d.value, 0),
    novos: rows.filter((r) => r.student.entryDate && diffDays(today, r.student.entryDate) >= 0 && diffDays(today, r.student.entryDate) <= 30).length,
    /** assumido: aluno com mais de um pagamento registrado */
    recorrentes: rows.filter((r) => r.paymentsCount > 1).length,
    ativos: ativos.length,
    inativos: rows.filter((r) => r.d.situation === "INATIVO").length,
    preCadastros: rows.filter((r) => r.d.situation === "PRÉ-CADASTRO").length,
    /** receita mensal prevista = soma do valor MENSAL dos planos dos ativos */
    receitaPrevista: ativos.reduce((s, r) => s + (r.d.plan?.monthlyValue ?? 0), 0),
  };
}

export function report(rows: Row[], payments: Payment[], today: string) {
  const dash = dashboard(rows, today);
  const curKey = monthKey(today);
  const receitaMes = payments.filter((p) => monthKey(p.date) === curKey).reduce((s, p) => s + p.total, 0);
  const pagMes = payments.filter((p) => monthKey(p.date) === curKey).length;
  const receitaAno = payments.filter((p) => p.date.slice(0, 4) === today.slice(0, 4)).reduce((s, p) => s + p.total, 0);
  const months = lastMonths(today, 12).map((m) => ({
    ...m,
    total: payments.filter((p) => monthKey(p.date) === m.key).reduce((s, p) => s + p.total, 0),
  }));
  const ativos = rows.filter((r) => r.d.situation === "ATIVO");
  const count = <T extends string>(keys: readonly T[], pick: (r: Row) => T | undefined) =>
    keys.map((k) => ({ label: k, value: ativos.filter((r) => pick(r) === k).length }));
  return {
    ...dash,
    receitaMes,
    pagMes,
    receitaAno,
    inadimplencia: dash.ativos ? dash.vencidos / dash.ativos : 0,
    months,
    countBy: count,
  };
}

export type { Channel };

/** Sugestão de plano por perfil (informativa). */
export function suggestedPlan(isMinor: boolean, hasHealthIssue: boolean, chosen: string): { planId: string; note?: string } {
  if (isMinor) return { planId: KIDS_PLAN, note: chosen !== KIDS_PLAN ? "⚠ Menor de 18 anos: plano alterado para KIDS. Conferir." : undefined };
  if (hasHealthIssue && chosen !== ADAPT_PLAN && chosen !== KIDS_PLAN) return { planId: chosen, note: "💡 Informou lesão/condição de saúde: avaliar plano ADAPT+." };
  return { planId: chosen };
}
