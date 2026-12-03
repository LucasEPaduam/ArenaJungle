import "server-only";
import { appNow } from "./clock";
import { todayISO } from "./dates";
import { repo } from "./repo";
import { buildRows, decidePayment, familyTargets, latestPaymentDate, toPayerMap } from "./rules";
import type { PaymentMethod, Plan, Settings, Student } from "./types";

/** Dados-base que quase toda tela precisa. */
export async function loadBase() {
  const r = repo();
  const [plans, settings] = await Promise.all([r.listPlans(), r.getSettings()]);
  return { r, plans, settings, today: todayISO(appNow()) };
}

export async function loadAdminData() {
  const base = await loadBase();
  const [students, payments, payers] = await Promise.all([base.r.listStudents(), base.r.listPayments(), base.r.listPayers()]);
  const rows = buildRows(students, payments, base.plans, base.settings, base.today);
  return { ...base, students, payments, payers, payersById: toPayerMap(payers), rows };
}

/** Mantém students.last_payment_date igual ao pagamento mais recente do histórico. */
export async function syncLastPayment(studentId: string) {
  const r = repo();
  const pays = await r.listPayments(studentId);
  const last = latestPaymentDate(pays);
  const s = await r.getStudent(studentId);
  if (s && s.lastPaymentDate !== last) await r.updateStudent(studentId, { lastPaymentDate: last });
}

/** O lançamento de um aluno: taxa de matrícula e correções são decididas por aluno. */
async function applyPayment(s: Student, plans: Plan[], settings: Settings, date: string, method: PaymentMethod, actor: string) {
  const r = repo();
  const existing = await r.listPayments(s.id);
  const decision = decidePayment(existing, s, plans.find((p) => p.id === s.planId), settings, { date, method });
  if (decision.action === "insert") await r.insertPayment(decision.payment);
  else await r.updatePayment(decision.id, decision.patch);
  await r.updateStudent(s.id, { paymentMethod: method });
  await syncLastPayment(s.id);
  await r.addAudit({ actor, action: decision.action === "insert" ? "pagamento.registrado" : "pagamento.corrigido", detail: `${s.id} · ${date} · ${method}` });
  return decision.action;
}

/**
 * Registra um pagamento aplicando as regras. Com o pagamento em família ligado, o mesmo
 * pagamento (data e forma) vai também para quem tem o mesmo pagador e vence junto.
 */
export async function recordPayment(studentId: string, date: string, method: PaymentMethod, actor: string) {
  const { r, plans, settings, today } = await loadBase();
  const s = await r.getStudent(studentId);
  if (!s) throw new Error("Aluno não encontrado.");
  if (s.entryDate && date < s.entryDate) throw new Error("A data do pagamento não pode ser anterior à data de entrada.");

  // quem entra no pagamento é decidido antes de qualquer lançamento
  const [students, payments, payers] = await Promise.all([r.listStudents(), r.listPayments(), r.listPayers()]);
  const targets = familyTargets(s, buildRows(students, payments, plans, settings, today), toPayerMap(payers), settings, date);

  const action = await applyPayment(s, plans, settings, date, method, actor);
  const included: string[] = [];
  for (const t of targets) {
    try {
      await applyPayment(t, plans, settings, date, method, actor);
    } catch (e) {
      console.error("Falha no pagamento em família:", e instanceof Error ? e.message : e);
      throw new Error(`Pagamento de ${s.name} registrado, mas falhou para ${t.name}. Registre esse aluno manualmente.`);
    }
    included.push(t.name);
  }
  return { action, included };
}
