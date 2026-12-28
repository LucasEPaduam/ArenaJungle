/**
 * Regras de negócio da Arena Jungle (seção 3 do documento de requisitos).
 * Funções PURAS: recebem dados + "hoje" e devolvem resultados. Sem banco, sem I/O.
 */
import { addDays, addMonths, diffDays, formatBR, monthLabel, monthKey, lastMonths } from "./dates";
import { ADAPT_PLAN, KIDS_PLAN } from "./types";
import type { Channel, MessageKey, Payer, Payment, PaymentMethod, Plan, Settings, Student } from "./types";
import { brNumber, normalizeName, phoneKey } from "./validators";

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
  /** valor a cobrar no ciclo (mensal × meses do ciclo) */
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

/** Texto e cor do status a partir dos dias que faltam para o vencimento (negativo = atraso). */
export function dueStatus(daysLeft: number, st: Settings): { statusText: string; statusKind: StatusKind } {
  let statusText: string;
  if (daysLeft === 0) statusText = "VENCE HOJE";
  else if (daysLeft > 0) statusText = `RESTAM ${daysLeft} ${daysLeft === 1 ? "DIA" : "DIAS"}`;
  else statusText = `VENCIDO HÁ ${-daysLeft} ${-daysLeft === 1 ? "DIA" : "DIAS"}`;

  let statusKind: StatusKind;
  if (-daysLeft > st.inactivateAfterDays) statusKind = "inactive";
  else if (daysLeft < 0) statusKind = "overdue";
  else if (daysLeft === 0) statusKind = "today";
  else if (daysLeft <= st.reminderDays) statusKind = "soon";
  else statusKind = "ok";

  return { statusText, statusKind };
}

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

  const { statusText, statusKind } = dueStatus(daysLeft, st);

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

export type MessageVar = "NOME" | "PLANO" | "VALOR" | "VENC" | "DIAS" | "PIX" | "QR" | "SEMESTRAL" | "QUEM";

export function renderMessage(template: string, vars: Partial<Record<MessageVar, string>>) {
  return template.replace(/\{(NOME|PLANO|VALOR|VENC|DIAS|PIX|QR|SEMESTRAL|QUEM)\}/g, (_, k: MessageVar) => vars[k] ?? "");
}

const paymentVars = (st: Settings) => ({ PIX: st.pixKey || "(chave Pix a configurar)", QR: st.pixQrUrl || "" });

/* ---------- pagador e cobrança agrupada ---------- */

export type PayerMap = Map<string, Payer>;
export const toPayerMap = (payers: Payer[]): PayerMap => new Map(payers.map((p) => [p.id, p]));

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

/** Nome de quem paga pelo aluno (o próprio, quando não há pagador). */
export const payerName = (s: Student, payers: PayerMap) => (s.payerId ? (payers.get(s.payerId)?.name ?? "") : s.name);
/** WhatsApp para onde vão as cobranças do aluno. */
export const billingPhone = (s: Student, payers: PayerMap) => (s.payerId ? (payers.get(s.payerId)?.whatsapp ?? "") : s.whatsapp);
/** Chave de agrupamento. Vazia = sem WhatsApp (nunca agrupa). */
export const payerKey = (s: Student, payers: PayerMap) => phoneKey(billingPhone(s, payers));

/** L = lembrete (1) · V = vencimento (2 e 3) · R = regularize (4) */
export type BillingPhase = "L" | "V" | "R";
const PHASE: Record<1 | 2 | 3 | 4, BillingPhase> = { 1: "L", 2: "V", 3: "V", 4: "R" };
export const MAX_NAMES = 6;

export interface BillingGroup {
  id: string;
  key: string; // vazia = SEM WHATSAPP
  phase: BillingPhase;
  /** quem paga por si primeiro, depois os dependentes por ordem de cadastro */
  members: Row[];
  /** primeiros nomes de todos os membros */
  names: string[];
  payerName: string;
  whatsapp: string;
  /** um único aluno que paga por si */
  selfOnly: boolean;
  total: number;
  due: string;
  daysLeft: number;
  statusText: string;
  statusKind: StatusKind;
  type: MessageType;
  hasLoyalty: boolean;
}

const memberOrder = (a: Row, b: Row) =>
  Number(!!a.student.payerId) - Number(!!b.student.payerId) || (a.student.registeredAt ?? "").localeCompare(b.student.registeredAt ?? "");

/** Cobranças pendentes (mensagens 1 a 4 de alunos ATIVOS), uma por pagador e fase. */
export function billingGroups(rows: Row[], payers: PayerMap, st: Settings): BillingGroup[] {
  const buckets = new Map<string, { key: string; phase: BillingPhase; members: Row[] }>();
  for (const r of rows) {
    const type = r.d.message;
    if (r.d.situation !== "ATIVO" || !type || type === 5) continue;
    const key = payerKey(r.student, payers);
    const phase = PHASE[type];
    const id = key ? `${key}|${phase}` : `sem:${r.student.id}`;
    const bucket = buckets.get(id) ?? { key, phase, members: [] };
    bucket.members.push(r);
    buckets.set(id, bucket);
  }
  return [...buckets]
    .map(([id, { key, phase, members }]): BillingGroup => {
      members.sort(memberOrder);
      const lead = members[0];
      const first = members.reduce((a, b) => (b.d.due! < a.d.due! ? b : a));
      return {
        id,
        key,
        phase,
        members,
        names: members.map((m) => firstName(m.student.name)),
        payerName: payerName(lead.student, payers),
        whatsapp: billingPhone(lead.student, payers),
        selfOnly: members.length === 1 && !lead.student.payerId,
        total: Math.round(members.reduce((sum, m) => sum + m.d.value, 0) * 100) / 100,
        due: first.d.due!,
        daysLeft: first.d.daysLeft!,
        ...dueStatus(first.d.daysLeft!, st),
        type: lead.d.message!,
        hasLoyalty: members.some((m) => (m.d.plan?.loyaltyMonths ?? 0) > 0),
      };
    })
    .sort((a, b) => a.due.localeCompare(b.due) || a.payerName.localeCompare(b.payerName));
}

/** "Ana, Pedro e Lia" (no máximo 6 nomes). */
export function listNames(names: string[]) {
  const shown = names.slice(0, MAX_NAMES);
  return shown.length < 2 ? (shown[0] ?? "") : `${shown.slice(0, -1).join(", ")} e ${shown[shown.length - 1]}`;
}

export function buildGroupMessage(g: BillingGroup, st: Settings) {
  return renderMessage(st.messages[MESSAGE_KEY[g.type]], {
    NOME: firstName(g.payerName),
    PLANO: g.selfOnly ? "do seu plano" : `do plano de ${listNames(g.names)}`,
    VALOR: brNumber(g.total),
    VENC: formatBR(g.due),
    DIAS: String(Math.abs(g.daysLeft)),
    SEMESTRAL: g.hasLoyalty ? `\n\n${st.messages.semestral}` : "",
    ...paymentVars(st),
  });
}

/** Reativação é sempre por aluno, enviada a quem paga. */
export function buildReactivationMessage(r: Row, payers: PayerMap, st: Settings) {
  const dependent = !!r.student.payerId;
  return renderMessage(st.messages.reativacao, {
    NOME: firstName(payerName(r.student, payers)),
    QUEM: dependent ? firstName(r.student.name) : "você",
    PLANO: dependent ? `do plano de ${firstName(r.student.name)}` : "do seu plano",
    VALOR: brNumber(r.d.value),
    VENC: formatBR(r.d.due),
    DIAS: r.d.daysLeft === null ? "" : String(Math.abs(r.d.daysLeft)),
    ...paymentVars(st),
  });
}

/**
 * Pagamento em família: os outros alunos do mesmo pagador que recebem o mesmo pagamento
 * (ativos, já matriculados na data, vencendo até data + tolerância e ainda não pagos nela).
 */
export function familyTargets(paid: Student, allRows: Row[], payers: PayerMap, st: Settings, date: string): Student[] {
  if (!st.familyPayment) return [];
  const key = payerKey(paid, payers);
  if (!key) return [];
  const limit = addDays(date, st.advanceToleranceDays);
  return allRows
    .filter(({ student: s, d }) =>
      s.id !== paid.id && payerKey(s, payers) === key && d.situation === "ATIVO" &&
      !!s.entryDate && s.entryDate <= date && !!d.due && d.due <= limit &&
      (!s.lastPaymentDate || s.lastPaymentDate < date))
    .map((r) => r.student);
}

/* ---------- vínculo aluno x pagador ---------- */

/** Linhas de pagador que representam o próprio aluno (mesmo WhatsApp e mesmo nome ou e-mail). */
export function ownPayers(s: Student, payers: Payer[]): Payer[] {
  const key = phoneKey(s.whatsapp);
  if (s.payerId || !key) return [];
  return payers.filter((p) =>
    phoneKey(p.whatsapp) === key &&
    (normalizeName(p.name) === normalizeName(s.name) || (!!s.email && p.email.toLowerCase() === s.email.toLowerCase())));
}

/** Pagador sem dependentes e que não é nenhum aluno. */
export const isOrphanPayer = (p: Payer, students: Student[]) =>
  !students.some((s) => s.payerId === p.id || ownPayers(s, [p]).length > 0);

/** O que acontece ao excluir um aluno: bloqueio (há dependentes pagos por ele) ou pagadores a remover junto. */
export function planDeletion(studentId: string, students: Student[], payers: Payer[]): { blocked?: string; orphanPayerIds: string[] } {
  const s = students.find((x) => x.id === studentId);
  if (!s) return { orphanPayerIds: [] };
  const rest = students.filter((x) => x.id !== studentId);
  const key = s.payerId ? "" : phoneKey(s.whatsapp);
  const blocking = key
    ? payers.find((p) =>
        phoneKey(p.whatsapp) === key && rest.some((x) => x.payerId === p.id) && !rest.some((x) => ownPayers(x, [p]).length > 0))
    : undefined;
  if (blocking)
    return { blocked: `${s.name} é o pagador de outros alunos. Troque o pagador dos dependentes (ou exclua-os) antes de excluir.`, orphanPayerIds: [] };
  const candidates = [...payers.filter((p) => p.id === s.payerId), ...ownPayers(s, payers)];
  return { orphanPayerIds: [...new Set(candidates.filter((p) => isOrphanPayer(p, rest)).map((p) => p.id))] };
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

/* ---------- taxas da maquininha ---------- */

export const MAX_FEE_RATE = 20;

/** Taxa em % digitada pelo admin: de 0 a 20, até 2 casas, com vírgula ou ponto; senão, null. */
export function parseFeeRate(value: string): number | null {
  const n = /^\d{1,2}([.,]\d{1,2})?$/.test(value) ? Number(value.replace(",", ".")) : NaN;
  return n <= MAX_FEE_RATE ? n : null;
}

/** Taxa e líquido de um pagamento: a taxa incide sobre o total e é arredondada em centavos (contas em inteiros). */
export function paymentNet(total: number, rate: number): { fee: number; net: number } {
  const cents = Math.round(total * 100);
  const fee = Math.round((cents * Math.round(rate * 100)) / 10_000);
  return { fee: fee / 100, net: (cents - fee) / 100 };
}

/** Recebido, taxas e líquido de vários pagamentos: soma os valores já arredondados de cada um. */
export function netTotals(payments: Pick<Payment, "method" | "total">[], rates: Settings["paymentFees"]) {
  let gross = 0, fee = 0, net = 0;
  for (const p of payments) {
    const one = paymentNet(p.total, rates[p.method] ?? 0);
    gross += Math.round(p.total * 100);
    fee += Math.round(one.fee * 100);
    net += Math.round(one.net * 100);
  }
  return { gross: gross / 100, fee: fee / 100, net: net / 100 };
}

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
