"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { CLASS_CAPACITY } from "@/config/booking";
import { parseCapacity } from "@/lib/booking";
import { monthLabel, parseDateInput } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { removeIfOrphan, syncOwnPayer, syncPayerStudent } from "@/lib/payers";
import type { Repo } from "@/lib/repo/types";
import { billingPhone, firstName, MAX_FEE_RATE, ownPayers, parseFeeRate, toPayerMap } from "@/lib/rules";
import { loadBase, recordPayment, syncLastPayment } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { CHANNELS, PAYMENT_METHODS, type Channel, type MessageKey, type PaymentMethod, type Plan, type Settings, type Student } from "@/lib/types";
import { cleanEmail, cleanName, formatCPF, normalizeName, normalizePhone, phoneKey } from "@/lib/validators";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string, fallback: number) => {
  const v = Number(txt(fd, k).replace(",", "."));
  return Number.isFinite(v) && v >= 0 ? v : fallback;
};
const method = (fd: FormData, k = "method"): PaymentMethod => ((PAYMENT_METHODS as readonly string[]).includes(txt(fd, k)) ? (txt(fd, k) as PaymentMethod) : "PIX");
const back = (fd: FormData, fallback: string) => {
  const to = txt(fd, "returnTo");
  return to.startsWith("/admin") ? to : fallback;
};

/* ---------- pagamentos ---------- */

export async function registerPaymentAction(fd: FormData) {
  const admin = await requireAdmin();
  const to = back(fd, "/admin");
  const { today } = await loadBase();
  const date = parseDateInput(txt(fd, "date"), today);
  if (!date) redirect(flash(to, "erro", "Data inválida. Digite só o dia ou dd/mm/aaaa."));
  const studentId = txt(fd, "studentId");
  if (!studentId) redirect(flash(to, "erro", "Escolha o aluno."));
  try {
    const { action, included } = await recordPayment(studentId, date, method(fd), admin.email);
    revalidatePath("/admin", "layout");
    const msg = action === "insert" ? "Pagamento registrado." : "Pagamento corrigido (data próxima ao anterior: linha atualizada, sem duplicar).";
    redirect(flash(to, "ok", included.length ? `${msg} Pagamento aplicado também a: ${included.map(firstName).join(", ")}.` : msg));
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
    if (typeof e === "object" && e && "digest" in e) throw e;
    redirect(flash(to, "erro", e instanceof Error ? e.message : "Não foi possível registrar."));
  }
}

export async function editPaymentAction(fd: FormData) {
  const admin = await requireAdmin();
  const to = back(fd, "/admin/entradas");
  const r = repo();
  const { today } = await loadBase();
  const date = parseDateInput(txt(fd, "date"), today);
  if (!date) redirect(flash(to, "erro", "Data inválida."));
  const id = txt(fd, "id");
  const studentId = txt(fd, "studentId");
  await r.updatePayment(id, { date, method: method(fd), month: monthLabel(date) });
  await syncLastPayment(studentId);
  await r.addAudit({ actor: admin.email, action: "pagamento.editado", detail: `${studentId} · ${date}` });
  revalidatePath("/admin", "layout");
  redirect(flash(to, "ok", "Pagamento atualizado."));
}

export async function deletePaymentAction(fd: FormData) {
  const admin = await requireAdmin();
  const to = back(fd, "/admin/entradas");
  const r = repo();
  await r.deletePayment(txt(fd, "id"));
  await syncLastPayment(txt(fd, "studentId"));
  await r.addAudit({ actor: admin.email, action: "pagamento.removido", detail: txt(fd, "studentId") });
  revalidatePath("/admin", "layout");
  redirect(flash(to, "ok", "Pagamento desfeito."));
}

/* ---------- alunos ---------- */

export async function confirmEnrollmentAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = txt(fd, "studentId");
  const to = `/admin/alunos/${id}`;
  const { r, today } = await loadBase();
  const entry = parseDateInput(txt(fd, "entryDate"), today);
  if (!entry) redirect(flash(to, "erro", "Data de entrada inválida."));
  await r.updateStudent(id, { entryDate: entry, paymentMethod: method(fd) });
  let included: string[] = [];
  let failure = "";
  if (fd.get("payNow") === "on") {
    try {
      included = (await recordPayment(id, entry, method(fd), admin.email)).included;
    } catch (e) {
      failure = e instanceof Error ? e.message : "Não foi possível registrar o pagamento.";
    }
  }
  await r.addAudit({ actor: admin.email, action: "matricula.confirmada", detail: `${id} · entrada ${entry}` });
  revalidatePath("/admin", "layout");
  if (failure) redirect(flash(to, "erro", `Matrícula confirmada, mas: ${failure}`));
  redirect(flash(to, "ok", included.length ? `Matrícula confirmada. Pagamento aplicado também a: ${included.map(firstName).join(", ")}.` : "Matrícula confirmada."));
}

function studentFields(fd: FormData) {
  const phone = normalizePhone(txt(fd, "whatsapp"));
  return {
    name: cleanName(txt(fd, "name")),
    whatsapp: phone.value,
    phoneComplete: phone.complete,
    email: cleanEmail(txt(fd, "email")),
    planId: txt(fd, "planId"),
    channel: ((CHANNELS as readonly string[]).includes(txt(fd, "channel")) ? txt(fd, "channel") : "OUTRO") as Channel,
    paymentMethod: (txt(fd, "paymentMethod") ? method(fd, "paymentMethod") : null) as PaymentMethod | null,
    notes: txt(fd, "notes"),
  };
}

type PayerChoice = { id: string; name: string; whatsapp: string; email: string } | null;

/** Lê e valida o bloco "Pagador" sem gravar nada. null = o próprio aluno paga. */
async function readPayer(fd: FormData, r: Repo, to: string): Promise<PayerChoice> {
  const id = txt(fd, "payerId");
  if (!id) return null;
  const name = cleanName(txt(fd, "payerName"));
  const phone = normalizePhone(txt(fd, "payerWhatsapp"));
  const email = cleanEmail(txt(fd, "payerEmail"));
  if (!name) redirect(flash(to, "erro", "Informe o nome do pagador."));
  if (!phone.complete) redirect(flash(to, "erro", "WhatsApp do pagador incompleto: use DDD + número."));
  if (email && !/^\S+@\S+\.\S+$/.test(email)) redirect(flash(to, "erro", "E-mail do pagador inválido."));
  const payers = await r.listPayers();
  if (id !== "new" && !payers.some((p) => p.id === id)) redirect(flash(to, "erro", "Pagador não encontrado."));
  const current = payers.find((p) => p.id === id);
  const phoneChanged = !current || phoneKey(current.whatsapp) !== phoneKey(phone.value);
  if (phoneChanged && payers.some((p) => p.id !== id && phoneKey(p.whatsapp) === phoneKey(phone.value)))
    redirect(flash(to, "erro", "Já existe um pagador com este WhatsApp: selecione-o na lista."));
  return { id, name, whatsapp: phone.value, email };
}

/** Cria ou atualiza o pagador escolhido e devolve o id para o aluno. */
async function savePayer(r: Repo, choice: PayerChoice, actor: string): Promise<string | null> {
  if (!choice) return null;
  const { id, ...data } = choice;
  if (id === "new") {
    const created = await r.createPayer(data);
    await r.addAudit({ actor, action: "pagador.criado", detail: created.id });
    return created.id;
  }
  const current = (await r.listPayers()).find((p) => p.id === id)!;
  if (current.name !== data.name || current.whatsapp !== data.whatsapp || current.email !== data.email) {
    await syncPayerStudent(r, current, data);
    await r.updatePayer(id, data);
    await r.addAudit({ actor, action: "pagador.editado", detail: id });
  }
  return id;
}

/** Duplicidade = mesmo nome + mesmo WhatsApp de cobrança. */
async function isDuplicate(r: Repo, name: string, phone: string, ignoreId = "") {
  const [students, payers] = await Promise.all([r.listStudents(), r.listPayers()]);
  const map = toPayerMap(payers);
  return !!phoneKey(phone) && students.some((s: Student) => s.id !== ignoreId && normalizeName(s.name) === normalizeName(name) && phoneKey(billingPhone(s, map)) === phoneKey(phone));
}

/** Quem paga por si precisa de WhatsApp; dependente pode ficar sem, mas não pode ter número pela metade. */
function phoneError(f: ReturnType<typeof studentFields>, payer: PayerChoice) {
  if (f.phoneComplete || (payer && !f.whatsapp)) return null;
  return "WhatsApp incompleto: use DDD + número (10 ou 11 dígitos).";
}

export async function saveStudentAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = txt(fd, "id");
  const to = `/admin/alunos/${id}`;
  const { r, today } = await loadBase();
  const before = await r.getStudent(id);
  if (!before) redirect("/admin");
  const f = studentFields(fd);
  if (!f.name) redirect(flash(to, "erro", "Informe o nome."));
  const entryRaw = txt(fd, "entryDate");
  const entry = entryRaw ? parseDateInput(entryRaw, today) : null;
  if (entryRaw && !entry) redirect(flash(to, "erro", "Data de entrada inválida."));
  const payer = await readPayer(fd, r, to);
  const phoneProblem = phoneError(f, payer);
  if (phoneProblem) redirect(flash(to, "erro", phoneProblem));
  const payers = await r.listPayers();
  if (payer && ownPayers({ ...before, ...f, payerId: null }, payers).some((p) => p.id === payer.id))
    redirect(flash(to, "erro", 'Este pagador é o próprio aluno: escolha "O próprio aluno".'));
  if (await isDuplicate(r, f.name, payer ? payer.whatsapp : f.whatsapp, id))
    redirect(flash(to, "erro", "Já existe outro aluno com este nome e WhatsApp de cobrança."));

  // sincroniza a linha de pagador do próprio aluno antes de gravar os dados novos
  await syncOwnPayer(r, before, { name: f.name, whatsapp: f.whatsapp, email: f.email });
  const payerId = await savePayer(r, payer, admin.email);
  const { phoneComplete: _pc, ...patch } = f;
  void _pc;
  await r.updateStudent(id, { ...patch, entryDate: entry, payerId });
  if (before.payerId && before.payerId !== payerId) await removeIfOrphan(r, before.payerId);
  const priv = (await r.getPrivate(id)) ?? { studentId: id, cpf: "", birthDate: null, address: "" };
  await r.savePrivate({ ...priv, cpf: txt(fd, "cpf") ? formatCPF(txt(fd, "cpf")) : "", address: txt(fd, "address"), birthDate: txt(fd, "birthDate") || null });
  await r.addAudit({ actor: admin.email, action: "aluno.editado", detail: id });
  revalidatePath("/admin", "layout");
  redirect(flash(to, "ok", "Aluno atualizado."));
}

export async function createStudentAction(fd: FormData) {
  const admin = await requireAdmin();
  const { r, today } = await loadBase();
  const f = studentFields(fd);
  const to = "/admin/alunos/novo";
  if (!f.name) redirect(flash(to, "erro", "Informe o nome."));
  if (!f.planId) redirect(flash(to, "erro", "Escolha o plano."));
  const entryRaw = txt(fd, "entryDate");
  const entry = entryRaw ? parseDateInput(entryRaw, today) : null;
  if (entryRaw && !entry) redirect(flash(to, "erro", "Data de entrada inválida."));
  const payer = await readPayer(fd, r, to);
  const phoneProblem = phoneError(f, payer);
  if (phoneProblem) redirect(flash(to, "erro", phoneProblem));
  if (await isDuplicate(r, f.name, payer ? payer.whatsapp : f.whatsapp)) redirect(flash(to, "erro", "Já existe um aluno com este nome e WhatsApp de cobrança."));
  const payerId = await savePayer(r, payer, admin.email);
  const { phoneComplete: _pc, ...rest } = f;
  void _pc;
  const created = await r.createStudent(
    { ...rest, entryDate: entry, lastPaymentDate: null, registeredAt: new Date().toISOString(), payerId, loyaltyAckAt: null, goal: "", experience: "", health: "", emergencyName: "", emergencyPhone: "", imageConsent: null },
    { cpf: "", birthDate: null, address: "" },
  );
  await r.addAudit({ actor: admin.email, action: "aluno.criado", detail: created.id });
  revalidatePath("/admin", "layout");
  redirect(flash(`/admin/alunos/${created.id}`, "ok", "Aluno cadastrado."));
}

/** Exclusão definitiva (LGPD). Exige confirmação digitando o nome do aluno. */
export async function deleteStudentAction(fd: FormData) {
  const admin = await requireAdmin();
  const id = txt(fd, "id");
  const r = repo();
  const s = await r.getStudent(id);
  if (!s) redirect("/admin");
  if (txt(fd, "confirm").toLowerCase() !== s.name.toLowerCase()) redirect(flash(`/admin/alunos/${id}`, "erro", "Digite o nome completo do aluno para confirmar a exclusão."));
  let failure = "";
  try {
    await r.deleteStudent(id);
  } catch (e) {
    failure = e instanceof Error ? e.message : "Não foi possível excluir.";
  }
  if (failure) redirect(flash(`/admin/alunos/${id}`, "erro", failure));
  await r.addAudit({ actor: admin.email, action: "aluno.excluido_lgpd", detail: id });
  revalidatePath("/admin", "layout");
  redirect(flash("/admin", "ok", "Dados do aluno excluídos definitivamente."));
}

/* ---------- solicitações ---------- */

export async function resolvePlanChangeAction(fd: FormData) {
  const admin = await requireAdmin();
  const r = repo();
  const id = txt(fd, "id");
  const approve = txt(fd, "decision") === "aprovar";
  const req = (await r.listPlanChanges()).find((x) => x.id === id);
  if (!req) redirect("/admin/solicitacoes");
  if (approve) await r.updateStudent(req.studentId, { planId: req.requestedPlanId });
  await r.resolvePlanChange(id, approve ? "APROVADO" : "RECUSADO");
  await r.addAudit({ actor: admin.email, action: approve ? "troca_plano.aprovada" : "troca_plano.recusada", detail: `${req.studentId} → ${req.requestedPlanId}` });
  revalidatePath("/admin", "layout");
  redirect(flash("/admin/solicitacoes", "ok", approve ? "Troca de plano aprovada." : "Pedido recusado."));
}

export async function resolvePrivacyAction(fd: FormData) {
  const admin = await requireAdmin();
  const r = repo();
  await r.resolvePrivacyRequest(txt(fd, "id"));
  await r.addAudit({ actor: admin.email, action: "privacidade.atendido", detail: txt(fd, "id") });
  revalidatePath("/admin", "layout");
  redirect(flash("/admin/solicitacoes", "ok", "Pedido marcado como atendido."));
}

/* ---------- configurações ---------- */

export async function saveSettingsAction(fd: FormData) {
  const admin = await requireAdmin();
  const { r, settings } = await loadBase();
  const msgKeys: MessageKey[] = ["lembrete", "vencimentoPix", "vencimentoRecepcao", "regularize", "reativacao", "semestral"];
  const classCapacity = parseCapacity(txt(fd, "classCapacity"));
  if (classCapacity === null)
    redirect(flash("/admin/configuracoes", "erro", `Vagas por aula: informe um número inteiro de ${CLASS_CAPACITY.min} a ${CLASS_CAPACITY.max}. Nada foi salvo.`));
  const paymentFees = { ...settings.paymentFees };
  for (const m of PAYMENT_METHODS) {
    const rate = parseFeeRate(txt(fd, `fee_${m}`));
    if (rate === null)
      redirect(flash("/admin/configuracoes", "erro", `Taxa de ${m}: informe um número de 0 a ${MAX_FEE_RATE}, com até 2 casas. Nada foi salvo.`));
    paymentFees[m] = rate;
  }
  const next: Settings = {
    ...settings,
    classCapacity,
    paymentFees,
    enrollmentFee: num(fd, "enrollmentFee", settings.enrollmentFee),
    reminderDays: Math.round(num(fd, "reminderDays", settings.reminderDays)),
    regularizeAfterDays: Math.round(num(fd, "regularizeAfterDays", settings.regularizeAfterDays)),
    inactivateAfterDays: Math.round(num(fd, "inactivateAfterDays", settings.inactivateAfterDays)),
    advanceToleranceDays: Math.round(num(fd, "advanceToleranceDays", settings.advanceToleranceDays)),
    familyPayment: fd.get("familyPayment") === "on",
    pixKey: txt(fd, "pixKey"),
    pixQrUrl: txt(fd, "pixQrUrl"),
    messages: Object.fromEntries(msgKeys.map((k) => [k, txt(fd, `msg_${k}`) || settings.messages[k]])) as Settings["messages"],
  };
  await r.saveSettings(next);
  await r.addAudit({ actor: admin.email, action: "config.salva", detail: "parâmetros e mensagens" });
  revalidatePath("/admin", "layout");
  redirect(flash("/admin/configuracoes", "ok", "Configurações salvas. Todos os cálculos já usam os novos valores."));
}

export async function savePlansAction(fd: FormData) {
  const admin = await requireAdmin();
  const { r, plans } = await loadBase();
  const next: Plan[] = plans.map((p) => ({
    ...p,
    frequency: txt(fd, `freq_${p.id}`) || p.frequency,
    cycleMonths: Math.max(1, Math.round(num(fd, `cycle_${p.id}`, p.cycleMonths))),
    loyaltyMonths: Math.round(num(fd, `loyalty_${p.id}`, p.loyaltyMonths)),
    monthlyValue: num(fd, `value_${p.id}`, p.monthlyValue),
    description: txt(fd, `desc_${p.id}`),
  }));
  const newName = txt(fd, "new_id").toUpperCase();
  if (newName && !next.some((p) => p.id === newName)) {
    next.push({ id: newName, frequency: txt(fd, "new_freq"), cycleMonths: Math.max(1, Math.round(num(fd, "new_cycle", 1))), loyaltyMonths: Math.round(num(fd, "new_loyalty", 0)), monthlyValue: num(fd, "new_value", 0), description: txt(fd, "new_desc"), sortOrder: plans.length + 1 });
  }
  await r.savePlans(next);
  await r.addAudit({ actor: admin.email, action: "planos.salvos", detail: next.map((p) => `${p.id}=${p.monthlyValue}`).join(", ") });
  revalidatePath("/", "layout");
  redirect(flash("/admin/configuracoes", "ok", "Planos salvos."));
}
