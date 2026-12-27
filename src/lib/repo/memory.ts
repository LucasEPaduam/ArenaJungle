/**
 * Repositório em memória para o MODO DEMO (sem Supabase configurado).
 * Os dados são fictícios, gerados em relação a "hoje", e somem ao reiniciar o servidor.
 */
import { CLOSURE_PRESETS, MODALITY_NAME, PLAN_BOOKING } from "../../config/booking";
import { closureFor } from "../closures";
import { newestFirst } from "../gallery";
import { demoGallery } from "./demoGallery";
import { atomicCheck, classesOn, occupiesSeat, usedBetween, usedInWeek, weekdayIndex, type Reservation } from "../booking";
import { appNow } from "../clock";
import { addDays, addMonths, monthLabel, todayISO } from "../dates";
import { DEFAULT_PLANS, DEFAULT_SETTINGS } from "../defaults";
import { planCharge, planDeletion } from "../rules";
import type {
  Album, AuditEntry, Channel, Closure, Coach, Payer, PayerPrivate, Payment, PaymentMethod, Photo, Plan, PlanChangeRequest, PrivacyRequest, RegistrationLog, Settings, Student, StudentPrivate,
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
  reservations: Reservation[];
  coaches: Coach[];
  closures: Closure[];
  albums: Album[];
  photos: Photo[];
}

const blank = (): Omit<Student, "id" | "name" | "whatsapp" | "email" | "planId" | "channel"> => ({
  payerId: null, loyaltyAckAt: null,
  entryDate: null, lastPaymentDate: null, paymentMethod: null, notes: "", registeredAt: null, goal: "Condicionamento físico",
  experience: "Iniciante (menos de 6 meses)", health: "Nenhuma", emergencyName: "Contato de Emergência", emergencyPhone: "+55 (92) 99000-0000",
  imageConsent: true,
});

/**
 * Fechamentos de exemplo, em datas FIXAS (os futuros e os dos últimos 7 dias):
 * sexta 01/01/2027 o dia inteiro e segunda 04/01/2027 só as aulas das 18:00 e 19:00.
 */
function demoClosures(today: string): Closure[] {
  const createdAt = new Date().toISOString();
  const [holiday, , maintenance] = CLOSURE_PRESETS;
  return [
    { id: uid(), startDate: "2027-01-01", endDate: "2027-01-01", times: null, message: holiday.text, createdAt },
    { id: uid(), startDate: "2027-01-04", endDate: "2027-01-04", times: ["18:00", "19:00"], message: maintenance.text, createdAt },
  ].filter((c) => c.endDate >= addDays(today, -7)); // um fechamento recente ainda conta (dia anterior do coach)
}

function seed(): Db {
  const today = todayISO(appNow());
  const db: Db = {
    plans: structuredClone(DEFAULT_PLANS),
    settings: { ...structuredClone(DEFAULT_SETTINGS), pixKey: "pix@arenajungle.exemplo", pixQrUrl: "" },
    students: [], priv: [], payers: [], payerPriv: [], payments: [], registrations: [], planChanges: [], privacy: [], audit: [], reservations: [],
    closures: demoClosures(today),
    ...demoGallery(uid),
    coaches: [{ id: uid(), name: "Coach Demo", email: "coach@exemplo.com", createdAt: new Date().toISOString() }],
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
  // check-in: limite da tolerância de atraso (5 dias libera, 6 bloqueia); sem ciclos pagos, o vencimento é a própria entrada
  add("Aline Nogueira", "MENSAL 3X", -5, 0, "PIX");
  add("Diego Ramos", "MENSAL 3X", -6, 0, "PIX");

  // família da planilha v6: Marta treina e paga por Enzo e Lia (vencidos há 2, 3 e 4 dias)
  const FAMILY_PHONE = "+55 (92) 98111-0001";
  const marta = payer("Marta Souza", FAMILY_PHONE, "marta@exemplo.com");
  add("Marta Souza", "SEMESTRAL 3X", -2, 0, "PIX", { whatsapp: FAMILY_PHONE });
  add("Enzo Souza", "KIDS", -3, 0, "PIX", { ...dep(marta), registeredAt: `${addDays(today, -7)}T14:00:00.000Z` });
  add("Lia Souza", "KIDS", -4, 0, "PIX", { ...dep(marta), registeredAt: `${addDays(today, -7)}T14:00:01.000Z` });

  add("Sônia Barros", "ADAPT+", 18, 2, "PIX"); // segunda aluna Adapt+ para o ranking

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
  seedReservations(db, today);
  return db;
}

/**
 * Treinos por semana em cada mês, de janeiro a novembro de 2026 (0 = mês sem treinar), nunca acima do plano.
 * `aulao` = também vai aos sábados (Jungle Aulão não conta no limite). Lia fica sem nenhum treino.
 */
const HISTORY: { name: string; perWeek: string; aulao?: boolean }[] = [
  { name: "Fernanda Dias", perWeek: "55355502555" },
  { name: "Camila Rocha", perWeek: "33534340333", aulao: true },
  { name: "Rafael Souza", perWeek: "23320355244" },
  { name: "Patrícia Gomes", perWeek: "44443000000" }, // inativa
  { name: "Gustavo Braga", perWeek: "32332313323" }, // Gustavo e Mariana empatam
  { name: "Mariana Costa", perWeek: "32332313323" },
  { name: "Thiago Lima", perWeek: "33203332330", aulao: true },
  { name: "Marta Souza", perWeek: "12233203212" },
  { name: "Enzo Souza", perWeek: "22122202222" },
  { name: "Larissa Mendes", perWeek: "11220212112", aulao: true },
  { name: "Eduardo Nunes", perWeek: "22212222022" },
  { name: "Sônia Barros", perWeek: "12122021221", aulao: true },
];
/** presenças de dezembro, contadas de 20/12 para trás */
const DECEMBER: [name: string, total: number][] = [
  ["Fernanda Dias", 5], ["Gustavo Braga", 3], ["Mariana Costa", 3], ["Enzo Souza", 2], ["Eduardo Nunes", 1], ["Patrícia Gomes", 1],
];
/** dias preferidos, nesta ordem: seg, qua, sex, ter, qui (assim uma semana entre dois meses não passa do limite) */
const WEEK_ORDER = [0, 2, 4, 1, 3];

/**
 * Presenças confirmadas para "Meus check-ins" e o ranking, em datas FIXAS de 2026.
 * Só entra o que tem 7 dias ou mais (com "hoje" simulado no passado, não mexe na semana atual).
 */
function seedHistory(db: Db, today: string, attend: (date: string, modality: string, name: string) => void) {
  const last = addDays(today, -7);
  const modalityOf = (name: string) => MODALITY_NAME[PLAN_BOOKING[db.students.find((s) => s.name === name)!.planId].codes[0]];

  for (const { name, perWeek, aulao } of HISTORY) {
    const modality = modalityOf(name);
    // 05/01/2026 é uma segunda-feira: descobre em quais dias da semana há aula da modalidade
    const days = WEEK_ORDER.filter((day) => classesOn(addDays("2026-01-05", day)).some((c) => c.modality === modality));
    // até sábado 28/11: a semana de 30/11 já é a de dezembro
    for (let date = "2026-01-01"; date <= "2026-11-28" && date <= last; date = addDays(date, 1)) {
      const times = Number(perWeek[Number(date.slice(5, 7)) - 1]);
      const day = weekdayIndex(date);
      if (day === 5) {
        if (aulao && times) attend(date, MODALITY_NAME[4], name);
      } else if (days.slice(0, times).includes(day)) attend(date, modality, name);
    }
  }

  for (const [name, total] of DECEMBER) {
    const modality = modalityOf(name);
    for (let date = "2026-12-20", done = 0; done < total; date = addDays(date, -1)) {
      if (!classesOn(date).some((c) => c.modality === modality)) continue;
      if (date <= last) attend(date, modality, name);
      done++;
    }
  }
}

/**
 * Check-ins de exemplo para testar sem Supabase (datas relativas a "hoje"; use DEMO_NOW num dia útil, por volta das 20:30):
 * - último dia anterior com Cross Training, 1ª aula: 2 alunos a confirmar, 1 presença já confirmada,
 *   1 falta (Mariana), 1 falta abonada, 1 visitante a confirmar e 1 check-in cancelado pelo aluno
 * - hoje: as duas últimas aulas de Cross Training; a penúltima LOTADA (12 de 12) e a última com
 *   5 alunos e 2 visitantes a confirmar (sábado só tem o aulão: fica com vagas)
 * - próximo dia com aula: a 1ª aula cheia e a 2ª com 7 de 12 (2 alunos + 5 visitantes), ainda não iniciadas
 * Visitantes nunca aparecem para alunos.
 */
function seedReservations(db: Db, today: string) {
  const stamp = new Date().toISOString();
  type Cls = { time: string; modality: string };
  type Extra = { origin?: Reservation["origin"]; attended?: boolean };
  const put = (date: string, cls: Cls, who: { studentId?: string; guest?: string }, status: Reservation["status"] = "reservado", extra: Extra = {}) =>
    db.reservations.push({
      id: uid(), studentId: who.studentId ?? null, guestName: who.guest ?? null, classDate: date, classTime: cls.time, modality: cls.modality,
      status, origin: extra.origin ?? "admin", createdAt: stamp, updatedAt: stamp,
      attendedAt: extra.attended ? new Date(`${date}T${cls.time}:00-04:00`).toISOString() : null, attendedBy: extra.attended ? "admin@demo" : null,
    });
  const guests = (date: string, cls: Cls | undefined, n: number, from = 1) => {
    if (cls) for (let i = from; i < from + n; i++) put(date, cls, { guest: `Visitante demo ${i}` });
  };
  const student = (name: string) => db.students.find((s) => s.name === name)!;
  const students = (date: string, cls: Cls | undefined, names: string[], status: Reservation["status"] = "reservado", extra: Extra = {}) => {
    if (cls) for (const n of names) put(date, cls, { studentId: student(n).id }, status, extra);
  };
  // aulas fechadas não recebem check-ins de exemplo (só os cancelados, no fim)
  const open = (date: string) => classesOn(date).filter((c) => !closureFor(db.closures, date, c.time));
  const cross = (date: string) => open(date).filter((c) => c.modality === "Cross Training");

  // cancelados pelos fechamentos de exemplo: lista com WhatsApp na tela Fechamentos
  const closed = (closure: Closure, time: string, who: { studentId?: string; guest?: string }) => {
    const cls = classesOn(closure.startDate).find((c) => c.time === time);
    if (!cls) return;
    put(closure.startDate, cls, who, "cancelado", { origin: "aluno" });
    db.reservations.at(-1)!.closureId = closure.id;
  };
  for (const c of db.closures) {
    if (c.times) {
      closed(c, "18:00", { studentId: student("Rafael Souza").id });
      closed(c, "18:00", { studentId: student("Lia Souza").id }); // dependente: WhatsApp do pagador
      closed(c, "19:00", { guest: "Visitante demo" });
    } else closed(c, "07:15", { studentId: student("Camila Rocha").id });
  }

  seedHistory(db, today, (date, modality, name) => {
    const classes = open(date).filter((c) => c.modality === modality);
    const cls = classes.find((c) => c.time === "16:00") ?? classes[0];
    students(date, cls, [name], "reservado", { attended: true });
  });

  // hoje (sábado só tem o aulão: fica com vagas; domingo não tem aula)
  const todays = cross(today);
  const toConfirm = todays.length ? todays.at(-1) : open(today)[0];
  if (todays.length) guests(today, todays.at(-2), 12);
  students(today, toConfirm, ["Diego Ramos", "Aline Nogueira", "Gustavo Braga", "Thiago Lima", "Juliana Prado"]);
  guests(today, toConfirm, 2);

  // próximo dia com aula (ainda não iniciada): domingo não tem aula
  let next = addDays(today, 1);
  while (!open(next).length) next = addDays(next, 1);
  const [first, second] = open(next);
  guests(next, first, second ? 12 : 7);
  students(next, second, ["Fernanda Dias", "Marta Souza"]);
  guests(next, second, 5);

  // último dia anterior com Cross Training
  let past = addDays(today, -1);
  while (!cross(past).length) past = addDays(past, -1);
  const pastClass = cross(past)[0];
  students(past, pastClass, ["Lucas Ferreira", "Bruno Teixeira"]); // a confirmar
  students(past, pastClass, ["Camila Rocha"], "reservado", { attended: true }); // já confirmado
  students(past, pastClass, ["Mariana Costa"], "faltou");
  students(past, pastClass, ["Patrícia Gomes"], "falta_abonada");
  put(past, pastClass, { guest: "Visitante demo 1" }); // visitante a confirmar
  students(past, pastClass, ["Rafael Souza"], "cancelado", { origin: "aluno" });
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
    d.reservations = d.reservations.filter((r) => r.studentId !== id);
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

  async listReservations({ from, to, studentIds }) {
    return sortBy(
      db().reservations.filter((r) => r.classDate >= from && r.classDate <= to && (!studentIds || (r.studentId !== null && studentIds.includes(r.studentId)))),
      (r) => `${r.classDate} ${r.classTime} ${r.createdAt}`,
    ).map((r) => ({ ...r }));
  },
  async getReservation(id) {
    const r = db().reservations.find((x) => x.id === id);
    return r ? { ...r } : null;
  },
  // sem await entre a conferência e a gravação: no Node isso já é atômico, como a função book_class no banco
  async createReservation(q) {
    const all = db().reservations;
    const own = q.studentId ? all.filter((r) => r.studentId === q.studentId) : [];
    const code = atomicCheck({
      seats: all.filter((r) => r.classDate === q.classDate && r.classTime === q.classTime && occupiesSeat(r)).length,
      capacity: q.capacity,
      duplicate: own.some((r) => r.classDate === q.classDate && r.classTime === q.classTime && occupiesSeat(r)),
      usedDay: usedBetween(own, q.classDate, q.classDate),
      usedWeek: usedInWeek(own, q.classDate, q.weeklyExempt),
      weeklyExempt: q.weeklyExempt.includes(q.modality),
      dailyLimit: q.studentId ? q.dailyLimit : null,
      weeklyLimit: q.studentId ? q.weeklyLimit : null,
    });
    if (code) return { ok: false, code };
    const now = new Date().toISOString();
    const reservation: Reservation = {
      id: uid(), studentId: q.studentId, guestName: q.studentId ? null : (q.guestName?.trim() || null), classDate: q.classDate, classTime: q.classTime,
      modality: q.modality, status: "reservado", origin: q.origin, createdAt: now, updatedAt: now,
    };
    all.push(reservation);
    return { ok: true, reservation: { ...reservation } };
  },
  async changeReservationStatus(id, from, to) {
    const r = db().reservations.find((x) => x.id === id);
    if (!r || !from.includes(r.status)) return false;
    r.status = to;
    r.attendedAt = null; // qualquer mudança de status limpa a presença confirmada
    r.attendedBy = null;
    r.updatedAt = new Date().toISOString();
    return true;
  },
  async confirmAttendance(id, by) {
    const r = db().reservations.find((x) => x.id === id);
    if (!r || r.status !== "reservado" || r.attendedAt) return false;
    r.attendedAt = new Date().toISOString();
    r.attendedBy = by;
    r.updatedAt = r.attendedAt;
    return true;
  },
  async undoAttendance(id) {
    const r = db().reservations.find((x) => x.id === id);
    if (!r || r.status !== "reservado" || !r.attendedAt) return false;
    r.attendedAt = null;
    r.attendedBy = null;
    r.updatedAt = new Date().toISOString();
    return true;
  },

  async closuresAvailable() { return true; },
  async listClosures() { return sortBy(db().closures, (c) => c.startDate).map((c) => ({ ...c })); },
  async createClosure(c) {
    const closure: Closure = { ...c, id: uid(), createdAt: new Date().toISOString() };
    db().closures.push(closure);
    return { ...closure };
  },
  async updateClosureMessage(id, message) {
    const c = db().closures.find((x) => x.id === id);
    if (c) c.message = message;
  },
  async deleteClosure(id) { db().closures = db().closures.filter((c) => c.id !== id); },
  async cancelForClosure(reservationId, closureId) {
    const r = db().reservations.find((x) => x.id === reservationId);
    if (!r || r.status !== "reservado" || r.attendedAt) return false;
    r.status = "cancelado";
    r.closureId = closureId;
    r.updatedAt = new Date().toISOString();
    return true;
  },

  async listCoaches() { return sortBy(db().coaches, (c) => c.name); },
  async findCoachByEmail(email) { return (email && db().coaches.find((c) => c.email === email.toLowerCase())) || null; },
  async createCoach(c) {
    const coach: Coach = { ...c, email: c.email.toLowerCase(), id: uid(), createdAt: new Date().toISOString() };
    db().coaches.push(coach);
    return coach;
  },
  async deleteCoach(id) { db().coaches = db().coaches.filter((c) => c.id !== id); },

  async galleryAvailable() { return true; },
  async listAlbums({ publishedOnly } = {}) {
    return newestFirst(db().albums.filter((a) => !publishedOnly || a.published)).map((a) => ({ ...a }));
  },
  async createAlbum(a) {
    const album: Album = { ...a, id: uid(), published: false, coverId: null, createdAt: new Date().toISOString() };
    db().albums.push(album);
    return { ...album };
  },
  async updateAlbum(id, patch) {
    const a = db().albums.find((x) => x.id === id);
    if (a) Object.assign(a, patch);
  },
  async deleteAlbum(id) {
    db().albums = db().albums.filter((a) => a.id !== id);
    db().photos = db().photos.filter((p) => p.albumId !== id);
  },
  async listPhotos(albumIds) { return sortBy(db().photos.filter((p) => albumIds.includes(p.albumId)), (p) => p.createdAt).map((p) => ({ ...p })); },
  // no modo demo o "arquivo" fica na memória, dentro do próprio endereço da imagem
  async addPhoto(albumId, files) {
    const url = (bytes: Uint8Array, type: string) => `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
    const photo: Photo = { id: uid(), albumId, url: url(files.photo, files.photoType), thumbUrl: url(files.thumb, files.thumbType), createdAt: new Date().toISOString() };
    db().photos.push(photo);
    return { ...photo };
  },
  async deletePhoto(id) { db().photos = db().photos.filter((p) => p.id !== id); },

  async addAudit(a) { db().audit.push({ ...a, id: uid(), at: new Date().toISOString() }); },
  async listAudit(limit = 200) { return [...db().audit].reverse().slice(0, limit); },
};
