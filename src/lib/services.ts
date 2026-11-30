import "server-only";
import { todayISO } from "./dates";
import { repo } from "./repo";
import { buildRows, decidePayment, latestPaymentDate } from "./rules";
import type { PaymentMethod } from "./types";

/** Dados-base que quase toda tela precisa. */
export async function loadBase() {
  const r = repo();
  const [plans, settings] = await Promise.all([r.listPlans(), r.getSettings()]);
  return { r, plans, settings, today: todayISO() };
}

export async function loadAdminData() {
  const base = await loadBase();
  const [students, payments] = await Promise.all([base.r.listStudents(), base.r.listPayments()]);
  const rows = buildRows(students, payments, base.plans, base.settings, base.today);
  return { ...base, students, payments, rows };
}

/** Mantém students.last_payment_date igual ao pagamento mais recente do histórico. */
export async function syncLastPayment(studentId: string) {
  const r = repo();
  const pays = await r.listPayments(studentId);
  const last = latestPaymentDate(pays);
  const s = await r.getStudent(studentId);
  if (s && s.lastPaymentDate !== last) await r.updateStudent(studentId, { lastPaymentDate: last });
}

/** Registra um pagamento aplicando as regras (taxa de matrícula, correção sem duplicar). */
export async function recordPayment(studentId: string, date: string, method: PaymentMethod, actor: string) {
  const { r, plans, settings } = await loadBase();
  const s = await r.getStudent(studentId);
  if (!s) throw new Error("Aluno não encontrado.");
  if (s.entryDate && date < s.entryDate) throw new Error("A data do pagamento não pode ser anterior à data de entrada.");
  const existing = await r.listPayments(studentId);
  const decision = decidePayment(existing, s, plans.find((p) => p.id === s.planId), settings, { date, method });
  if (decision.action === "insert") await r.insertPayment(decision.payment);
  else await r.updatePayment(decision.id, decision.patch);
  await r.updateStudent(studentId, { paymentMethod: method });
  await syncLastPayment(studentId);
  await r.addAudit({ actor, action: decision.action === "insert" ? "pagamento.registrado" : "pagamento.corrigido", detail: `${studentId} · ${date} · ${method}` });
  return decision.action;
}
