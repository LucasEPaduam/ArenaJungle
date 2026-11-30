/**
 * Repositório em memória para o MODO DEMO (sem Supabase configurado).
 * Os dados são fictícios, gerados em relação a "hoje", e somem ao reiniciar o servidor.
 */
import { addDays, addMonths, monthLabel, todayISO } from "../dates";
import { DEFAULT_PLANS, DEFAULT_SETTINGS } from "../defaults";
import { planCharge, planDeletion } from "../rules";
import type {
  AuditEntry, Channel, Payer, PayerPrivate, Payment, PaymentMethod, Plan, PlanChangeRequest, PrivacyRequest, RegistrationLog, Settings, Student, StudentPrivate,
} from "../types";
import type { Repo } from "./types";

const uid = () => crypto.randomUUID();

interface Db {
  plans: Plan[];
  settings: Settings;
  students: Student[];
  priv: StudentPrivate[];
  payers: Payer[];
  payerPriv: PayerPrivate[];
  payments: Payment[];
  registrations: RegistrationLog[];
  planChanges: PlanChangeRequest[];
  privacy: PrivacyRequest[];
  audit: AuditEntry[];
}

const blank = (): Omit<Student, "id" | "name" | "whatsapp" | "email" | "planId" | "channel"> => ({
  payerId: null, loyaltyAckAt: null,
  entryDate: null, lastPaymentDate: null, paymentMethod: null, notes: "", registeredAt: null, goal: "Condicionamento físico",
  experience: "Iniciante (menos de 6 meses)", health: "Nenhuma", emergencyName: "Contato de Emergência", emergencyPhone: "+55 (92) 99000-0000",
  imageConsent: true,
});

function seed(): Db {
  const today = todayISO();
  const db: Db = {
    plans: structuredClone(DEFAULT_PLANS),
    settings: { ...structuredClone(DEFAULT_SETTINGS), pixKey: "pix@arenajungle.exemplo", pixQrUrl: "" },
    students: [], priv: [], payers: [], payerPriv: [], payments: [], registrations: [], planChanges: [], privacy: [], audit: [],
  };
  const planMap = new Map(db.plans.map((p) => [p.id, p]));
  let n = 0;
  const phone = () => `+55 (92) 9${String(8000 + ++n * 137).padStart(4, "0")}-${String(1000 + n * 311).slice(-4)}`;
  const CPFS = ["529.982.247-25", "111.444.777-35", "168.995.350-09"];

  /** delta = dias até o vencimento (negativo = atrasado); k = ciclos já pagos. */
  const add = (name: string, planId: string, delta: number, k: number, method: PaymentMethod | null, extra: Partial<Student> = {}, channel: Channel = "INDICAÇÃO") => {
    const plan = planMap.get(planId)!;
    const due = addDays(today, delta);
    const entry = addMonths(due, -k * plan.cycleMonths);
    const id = uid();
    const s: Student = {
      ...blank(), id, name, whatsapp: phone(), email: `${name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@exemplo.com`,
      planId, channel, entryDate: entry, paymentMethod: method, registeredAt: `${addDays(entry, -2)}T14:00:00.000Z`, ...extra,
    };
    for (let j = 0; j < k; j++) {
      const date = addMonths(entry, j * plan.cycleMonths);
      const fee = j === 0 ? db.settings.enrollmentFee : 0;
      const value = planCharge(plan);
      db.payments.push({ id: uid(), studentId: id, date, method: method ?? "PIX", planId, planValue: value, enrollmentFee: fee, total: value + fee, month: monthLabel(date), createdAt: `${date}T12:00:00.000Z` });
      s.lastPaymentDate = date;
    }
    db.students.push(s);
    db.priv.push({ studentId: id, cpf: CPFS[n % 3], birthDate: planId === "KIDS" ? "2015-06-12" : "1992-03-20", address: "Rua Exemplo, 100" });
    return s;
  };

  /** pagador de demonstração; `priv` só para quem não treina */
  const payer = (name: string, whatsapp: string, email: string, priv = false) => {
    const id = uid();
    db.payers.push({ id, name, whatsapp, email, createdAt: new Date().toISOString() });
    if (priv) db.payerPriv.push({ payerId: id, cpf: CPFS[0], birthDate: "1985-08-02", address: "Rua Exemplo, 200" });
    return id;
  };
  /** dependente: sem contato próprio; a cobrança vai para o pagador */
  const dep = (payerId: string): Partial<Student> => ({ payerId, whatsapp: "", email: "" });

  add("Mariana Costa", "MENSAL 3X", 20, 5, "PIX", {}, "REDES SOCIAIS");
  add("Rafael Souza", "MENSAL 5X", 2, 3, "PIX");
  add("Juliana Prado", "MENSAL 3X", 0, 2, "DINHEIRO", {}, "PANFLETO");
  add("Thiago Lima", "SEMESTRAL 3X", -1, 1, "CRÉDITO", {}, "VENDA DIRETA");
  add("Camila Rocha", "MENSAL 5X", -3, 4, "PIX", {}, "TRÁFEGO PAGO");
  add("Bruno Teixeira", "MENSAL 3X", -9, 6, "PIX");
  add("Larissa Mendes", "KIDS", 9, 2, "PIX", dep(payer("Paula Mendes", "+55 (92) 99123-4567", "paula@exemplo.com", true))); // pagadora que só paga
  add("Eduardo Nunes", "ADAPT+", 14, 3, "TRANSFERÊNCIA", { health: "Cirurgia no joelho (2025)" });
  add("Fernanda Dias", "SEMESTRAL 5X", 27, 1, "PIX", {}, "INDICAÇÃO");
  add("Gustavo Braga", "MENSAL 3X", 25, 1, "PIX", {}, "REDES SOCIAIS");
  add("Lucas Ferreira", "MENSAL 3X", 1, 8, "TRANSFERÊNCIA");
  add("Patrícia Gomes", "MENSAL 5X", -15, 3, "DÉBITO");

  // família da planilha v6: Marta treina e paga por Enzo e Lia (vencidos há 2, 3 e 4 dias)
  const FAMILY_PHONE = "+55 (92) 98111-0001";
  const marta = payer("Marta Souza", FAMILY_PHONE, "marta@exemplo.com");
  add("Marta Souza", "SEMESTRAL 3X", -2, 0, "PIX", { whatsapp: FAMILY_PHONE });
  add("Enzo Souza", "KIDS", -3, 0, "PIX", { ...dep(marta), registeredAt: `${addDays(today, -7)}T14:00:00.000Z` });
  add("Lia Souza", "KIDS", -4, 0, "PIX", { ...dep(marta), registeredAt: `${addDays(today, -7)}T14:00:01.000Z` });

  const pre = (name: string, planId: string, notes: string, extra: Partial<Student> = {}) => {
    const id = uid();
    db.students.push({ ...blank(), id, name, whatsapp: phone(), email: `${name.split(" ")[0].toLowerCase()}@exemplo.com`, planId, channel: "REDES SOCIAIS", notes, registeredAt: new Date().toISOString(), ...extra });
    db.priv.push({ studentId: id, cpf: CPFS[0], birthDate: "1998-01-15", address: "Av. Exemplo, 50" });
    db.registrations.push({ id: uid(), createdAt: new Date().toISOString(), status: "OK", studentId: id, name, whatsapp: db.students.at(-1)!.whatsapp, note: notes });
  };
  pre("Isabela Martins", "MENSAL 3X", "💡 Informou lesão/condição de saúde: avaliar plano ADAPT+.", { health: "Tendinite no ombro direito" });
  pre("Davi Oliveira", "KIDS", "⚠ Menor de 18 anos: plano alterado para KIDS. Conferir.");
  db.registrations.push({ id: uid(), createdAt: new Date().toISOString(), status: "DUPLICADO", studentId: null, name: "Mariana Costa", whatsapp: db.students[0].whatsapp, note: "WhatsApp já cadastrado: nenhum aluno novo foi criado." });

  const lari = db.students.find((s) => s.name === "Larissa Mendes")!;
  db.planChanges.push({ id: uid(), studentId: db.students[7].id, requestedPlanId: "MENSAL 3X", reason: "Já me recuperei da cirurgia e posso voltar ao treino normal.", status: "PENDENTE", createdAt: new Date().toISOString() });
  db.privacy.push({ id: uid(), studentId: lari.id, kind: "ACESSO", message: "Gostaria de uma cópia dos dados da minha filha.", status: "PENDENTE", createdAt: new Date().toISOString() });
  return db;
}

const g = globalThis as unknown as { __arenaDb?: Db };
const db = () => (g.__arenaDb ??= seed());

const sortBy = <T,>(a: T[], f: (x: T) => string) => [...a].sort((x, y) => f(x).localeCompare(f(y)));

export const memoryRepo: Repo = {
  mode: "demo",

  async listPlans() { return sortBy(db().plans, (p) => String(p.sortOrder).padStart(3, "0")); },
  async savePlans(plans) { db().plans = structuredClone(plans); },
  async getSettings() { return structuredClone(db().settings); },
  async saveSettings(s) { db().settings = structuredClone(s); },

  async listStudents() { return sortBy(db().students, (s) => s.registeredAt ?? ""); },
  async getStudent(id) { return db().students.find((s) => s.id === id) ?? null; },
  async findStudentByEmail(email) { return (email && db().students.find((s) => s.email.toLowerCase() === email.toLowerCase())) || null; },
  async createStudent(s, priv) {
    const st = { ...s, id: uid() };
    db().students.push(st);
    if (priv) db().priv.push({ ...priv, studentId: st.id });
    return st;
  },
  async updateStudent(id, patch) {
    const s = db().students.find((x) => x.id === id);
    if (s) Object.assign(s, patch);
  },
  async deleteStudent(id) {
    const d = db();
    const plan = planDeletion(id, d.students, d.payers);
    if (plan.blocked) throw new Error(plan.blocked);
    d.students = d.students.filter((s) => s.id !== id);
    d.priv = d.priv.filter((p) => p.studentId !== id);
    d.payments = d.payments.filter((p) => p.studentId !== id);
    d.planChanges = d.planChanges.filter((p) => p.studentId !== id);
    d.privacy = d.privacy.filter((p) => p.studentId !== id);
    d.registrations = d.registrations.filter((r) => r.studentId !== id);
    for (const payerId of plan.orphanPayerIds) await memoryRepo.deletePayer(payerId);
  },

  async listPayers() { return sortBy(db().payers, (p) => p.name); },
  async findPayersByEmail(email) { return email ? db().payers.filter((p) => p.email.toLowerCase() === email.toLowerCase()) : []; },
  async createPayer(p, priv) {
    const payer: Payer = { ...p, id: uid(), createdAt: new Date().toISOString() };
    db().payers.push(payer);
    if (priv) db().payerPriv.push({ ...priv, payerId: payer.id });
    return payer;
  },
  async updatePayer(id, patch) {
    const p = db().payers.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
  },
  async deletePayer(id) {
    const d = db();
    if (d.students.some((s) => s.payerId === id)) throw new Error("Este pagador ainda tem dependentes.");
    d.payers = d.payers.filter((p) => p.id !== id);
    d.payerPriv = d.payerPriv.filter((p) => p.payerId !== id);
  },
  async getPayerPrivate(payerId) { return db().payerPriv.find((p) => p.payerId === payerId) ?? null; },

  async getPrivate(id) { return db().priv.find((p) => p.studentId === id) ?? null; },
  async savePrivate(p) {
    const d = db();
    d.priv = d.priv.filter((x) => x.studentId !== p.studentId).concat(p);
  },

  async listPayments(studentId) {
    return sortBy(db().payments.filter((p) => !studentId || p.studentId === studentId), (p) => p.date);
  },
  async insertPayment(p) {
    const pay: Payment = { ...p, id: uid(), createdAt: new Date().toISOString() };
    db().payments.push(pay);
    return pay;
  },
  async updatePayment(id, patch) {
    const p = db().payments.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
  },
  async deletePayment(id) { db().payments = db().payments.filter((p) => p.id !== id); },

  async listRegistrations() { return [...db().registrations].reverse(); },
  async logRegistration(r) { db().registrations.push({ ...r, id: uid(), createdAt: new Date().toISOString() }); },

  async listPlanChanges(studentId) { return db().planChanges.filter((r) => !studentId || r.studentId === studentId).reverse(); },
  async createPlanChange(r) { db().planChanges.push({ ...r, id: uid(), createdAt: new Date().toISOString(), status: "PENDENTE" }); },
  async resolvePlanChange(id, status) {
    const r = db().planChanges.find((x) => x.id === id);
    if (r) r.status = status;
  },

  async listPrivacyRequests(studentId) { return db().privacy.filter((r) => !studentId || r.studentId === studentId).reverse(); },
  async createPrivacyRequest(r) { db().privacy.push({ ...r, id: uid(), createdAt: new Date().toISOString(), status: "PENDENTE" }); },
  async resolvePrivacyRequest(id) {
    const r = db().privacy.find((x) => x.id === id);
    if (r) r.status = "ATENDIDO";
  },

  async addAudit(a) { db().audit.push({ ...a, id: uid(), at: new Date().toISOString() }); },
  async listAudit(limit = 200) { return [...db().audit].reverse().slice(0, limit); },
};
