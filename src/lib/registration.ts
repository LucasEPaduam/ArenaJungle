/** Processamento do cadastro online (handoff, seção 5). Funções puras: recebem o envio e o que já existe. */
import { ageOn, cleanEmail, cleanName, formatCPF, isValidCPF, normalizeName, normalizePhone, phoneKey } from "./validators";
import { billingPhone, suggestedPlan, toPayerMap } from "./rules";
import { ADAPT_PLAN, KIDS_PLAN } from "./types";
import type { Channel, Payer, PayerPrivate, Plan, Student, StudentPrivate } from "./types";

export const MAX_DEPENDENTS = 4;

export interface TrainingInput {
  planId: string;
  health: string;
  /** "Li e estou ciente" da regra do desconto (obrigatório em plano com fidelidade) */
  loyaltyAck: boolean;
}
export interface DependentInput extends TrainingInput {
  name: string;
  birthDate: string; // ISO
  cpf: string;
}
export interface RegistrationInput {
  /* quem preenche = pagador */
  name: string;
  birthDate: string;
  cpf: string;
  whatsapp: string;
  email: string;
  address: string;
  channel: Channel;
  emergencyName: string;
  emergencyPhone: string;
  /** treino do próprio pagador; null = somente dependente(s) */
  self: (TrainingInput & { goal: string; experience: string }) | null;
  dependents: DependentInput[];
  notes: string;
  acceptTruth: boolean;
  acceptPrivacy: boolean;
  imageConsent: boolean | null;
}

export interface RegistrationContext {
  students: Student[];
  payers: Payer[];
  plans: Plan[];
}

export interface NewStudent {
  student: Omit<Student, "id" | "payerId">;
  priv: Omit<StudentPrivate, "studentId">;
  dependent: boolean;
  notes: string[];
}
/** Pagador a vincular aos dependentes: um já existente (nunca é alterado) ou um novo. */
export type PayerPlan =
  | { existingId: string }
  | { create: Omit<Payer, "id" | "createdAt">; priv: Omit<PayerPrivate, "payerId"> | null };

export interface Duplicate {
  name: string;
  existingId: string;
}
export type RegistrationOutcome =
  | { status: "ERRO"; errors: string[] }
  | { status: "DUPLICADO"; duplicates: Duplicate[]; note: string }
  | { status: "OK"; students: NewStudent[]; payer: PayerPlan | null; duplicates: Duplicate[] };

const NO_HEALTH = /^(nenhum[ao]?|n[aã]o( tenho| possuo)?|no|n\/a|nada|-+|—|sem (nada|les[aã]o|restri[cç][aã]o))\s*\.?$/i;
export const DUPLICATE_NOTE = "Já cadastrado com este nome e WhatsApp: nenhum aluno novo foi criado para ele.";

export function processRegistration(input: RegistrationInput, ctx: RegistrationContext, today: string, nowISO: string): RegistrationOutcome {
  const planOf = new Map(ctx.plans.map((p) => [p.id, p]));
  const errors: string[] = [];
  const req = (v: string, label: string) => {
    if (!v?.trim()) errors.push(`${label} é obrigatório.`);
  };
  const ageOf = (birth: string) => (/^\d{4}-\d{2}-\d{2}$/.test(birth) ? ageOn(birth, today) : null);
  /** menor de 18 vai para KIDS antes de qualquer outra conferência */
  const finalPlan = (t: TrainingInput, birth: string) => {
    const age = ageOf(birth);
    return age !== null && age < 18 ? KIDS_PLAN : t.planId;
  };
  const checkTraining = (t: TrainingInput, birth: string, who: string) => {
    req(t.health, `${who}Lesões/saúde/medicamentos (escreva "Nenhuma" se não houver)`);
    req(t.planId, `${who}Plano`);
    if (t.planId && !planOf.has(t.planId)) errors.push(`${who}Plano inválido.`);
    if ((planOf.get(finalPlan(t, birth))?.loyaltyMonths ?? 0) > 0 && !t.loyaltyAck)
      errors.push(`${who}Marque "Li e estou ciente" no aviso do plano semestral.`);
  };

  req(input.name, "Nome completo");
  req(input.birthDate, "Data de nascimento");
  req(input.cpf, "CPF");
  req(input.whatsapp, "WhatsApp");
  req(input.email, "E-mail");
  req(input.address, "Endereço");
  req(input.emergencyName, "Nome do contato de emergência");
  req(input.emergencyPhone, "Telefone do contato de emergência");
  if (input.email && !/^\S+@\S+\.\S+$/.test(input.email.trim())) errors.push("E-mail inválido.");
  if (input.self) {
    req(input.self.goal, "Objetivo principal");
    req(input.self.experience, "Experiência com exercícios");
    checkTraining(input.self, input.birthDate, "");
  }
  if (!input.self && !input.dependents.length) errors.push("Informe quem vai treinar: você ou pelo menos um dependente.");
  if (input.dependents.length > MAX_DEPENDENTS) errors.push(`É possível cadastrar até ${MAX_DEPENDENTS} dependentes por ficha.`);
  input.dependents.forEach((dep, i) => {
    const who = `Dependente ${i + 1}: `;
    req(dep.name, `${who}Nome completo`);
    req(dep.birthDate, `${who}Data de nascimento`);
    req(dep.cpf, `${who}CPF`);
    checkTraining(dep, dep.birthDate, who);
  });
  if (!input.acceptTruth) errors.push("É necessário aceitar o termo de veracidade e responsabilidade.");
  if (!input.acceptPrivacy) errors.push("É necessário aceitar o termo de privacidade (LGPD).");
  if (errors.length) return { status: "ERRO", errors };

  const phone = normalizePhone(input.whatsapp);
  const key = phoneKey(input.whatsapp);
  const fillerName = cleanName(input.name);
  const email = cleanEmail(input.email);
  const payers = toPayerMap(ctx.payers);

  /** duplicidade = mesmo nome + mesmo WhatsApp de cobrança */
  const findDuplicate = (name: string) =>
    key.length >= 10
      ? ctx.students.find((s) => normalizeName(s.name) === normalizeName(name) && phoneKey(billingPhone(s, payers)) === key)
      : undefined;

  const people = [
    ...(input.self ? [{ dependent: false, name: fillerName, birthDate: input.birthDate, cpf: input.cpf, training: input.self }] : []),
    ...input.dependents.map((d) => ({ dependent: true, name: cleanName(d.name), birthDate: d.birthDate, cpf: d.cpf, training: d })),
  ];
  const duplicates: Duplicate[] = [];
  const fresh = people.filter((p) => {
    const dup = findDuplicate(p.name);
    if (dup) duplicates.push({ name: p.name, existingId: dup.id });
    return !dup;
  });
  if (!fresh.length) return { status: "DUPLICADO", duplicates, note: DUPLICATE_NOTE };

  /* ---- pagador (só quando há dependentes a criar) ---- */
  const payerWarnings: string[] = [];
  let payer: PayerPlan | null = null;
  if (fresh.some((p) => p.dependent)) {
    const samePhone = key ? ctx.payers.filter((p) => phoneKey(p.whatsapp) === key) : [];
    const existing = samePhone.find((p) => normalizeName(p.name) === normalizeName(fillerName)) ?? samePhone[0];
    if (existing) {
      payer = { existingId: existing.id };
      if (normalizeName(existing.name) !== normalizeName(fillerName) || existing.email.toLowerCase() !== email)
        payerWarnings.push("⚠ Já existe pagador com este WhatsApp e nome ou e-mail diferente: conferir antes de matricular (o pagamento em família incluiria este aluno).");
    } else {
      const alreadyStudent = !!findDuplicate(fillerName);
      payer = {
        create: { name: fillerName, whatsapp: phone.value, email },
        priv: input.self || alreadyStudent ? null : { cpf: formatCPF(input.cpf), birthDate: input.birthDate || null, address: input.address.trim() },
      };
    }
  }

  /* ---- alunos ---- */
  const taken = new Set(ctx.students.map((s) => s.name.toLowerCase()));
  const fillerAge = ageOf(input.birthDate);
  const students = fresh.map((p, index): NewStudent => {
    const notes: string[] = [];
    if (index === 0) {
      if (!phone.complete) notes.push("⚠ WhatsApp de quem preencheu está incompleto.");
      if (!isValidCPF(input.cpf)) notes.push("⚠ CPF de quem preencheu com dígito verificador inválido.");
    }

    let name = p.name;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${p.name} (${n})`;
    taken.add(name.toLowerCase());
    if (name !== p.name) notes.push("⚠ Nome repetido com telefone diferente: conferir se é a mesma pessoa.");

    const age = ageOf(p.birthDate);
    const minor = age !== null && age < 18;
    const health = NO_HEALTH.test(p.training.health.trim()) ? "Nenhuma" : p.training.health.trim();
    const plan = suggestedPlan(minor, health !== "Nenhuma", p.training.planId);
    if (plan.note) notes.push(plan.note);
    if (!minor && age !== null && plan.planId === KIDS_PLAN) notes.push(`⚠ Plano Kids escolhido, mas o nascimento indica ${age} anos: conferir.`);
    if (minor && !p.dependent) notes.push("⚠ Quem preencheu é menor de 18 anos: exigir responsável legal.");
    if (p.dependent && fillerAge !== null && fillerAge < 18) notes.push("⚠ O pagador é menor de 18 anos: exigir responsável legal.");
    if (p.dependent && !isValidCPF(p.cpf)) notes.push("⚠ CPF do aluno com dígito verificador inválido.");
    if (p.dependent) notes.push(...payerWarnings);

    const self = !p.dependent ? input.self : null;
    const student: NewStudent["student"] = {
      name,
      whatsapp: p.dependent ? "" : phone.value, // dependente: nunca inventar contato
      email: p.dependent ? "" : email,
      entryDate: null, // pré-cadastro: o admin confirma a matrícula
      lastPaymentDate: null,
      paymentMethod: null,
      planId: plan.planId,
      channel: input.channel,
      notes: [index === 0 ? input.notes.trim() : "", ...notes].filter(Boolean).join(" | "),
      // milissegundo por posição: mantém a ordem da ficha nas listas e mensagens
      registeredAt: new Date(Date.parse(nowISO) + index).toISOString(),
      loyaltyAckAt: (planOf.get(plan.planId)?.loyaltyMonths ?? 0) > 0 && p.training.loyaltyAck ? nowISO : null,
      goal: self?.goal ?? "",
      experience: self?.experience ?? "",
      health,
      emergencyName: cleanName(input.emergencyName),
      emergencyPhone: normalizePhone(input.emergencyPhone).value,
      imageConsent: input.imageConsent,
    };
    // o endereço informado é o de quem preenche; para o dependente guardam-se só CPF e nascimento
    const priv = { cpf: formatCPF(p.cpf), birthDate: p.birthDate || null, address: p.dependent ? "" : input.address.trim() };
    return { student, priv, dependent: p.dependent, notes };
  });

  return { status: "OK", students, payer, duplicates };
}

export { KIDS_PLAN, ADAPT_PLAN };
