/** Processamento do cadastro online (seção 6). Função pura: recebe o envio e os alunos existentes. */
import { ageOn } from "./validators";
import { cleanEmail, cleanName, cleanSocial, formatCPF, isValidCPF, normalizeName, normalizePhone, phoneKey } from "./validators";
import { suggestedPlan } from "./rules";
import { ADAPT_PLAN, KIDS_PLAN } from "./types";
import type { Channel, Student, StudentPrivate } from "./types";

export interface RegistrationInput {
  name: string;
  birthDate: string; // ISO
  cpf: string;
  whatsapp: string;
  email: string;
  address: string;
  instagram: string;
  tiktok: string;
  channel: Channel;
  emergencyName: string;
  emergencyPhone: string;
  goal: string;
  experience: string;
  health: string;
  isMinor: boolean; // resposta do aluno
  guardianName: string;
  guardianCpf: string;
  guardianRelation: string;
  guardianPhone: string;
  planId: string;
  notes: string;
  acceptTruth: boolean;
  acceptPrivacy: boolean;
  imageConsent: boolean | null;
}

export type RegistrationOutcome =
  | { status: "ERRO"; errors: string[] }
  | { status: "DUPLICADO"; existingId: string; note: string }
  | { status: "OK"; student: Omit<Student, "id">; priv: Omit<StudentPrivate, "studentId">; notes: string[] };

const NO_HEALTH = /^(nenhuma?|nada|n[aã]o( tenho| possuo)?|-|—|n\/a)\.?$/i;

export function processRegistration(input: RegistrationInput, existing: Student[], today: string, nowISO: string): RegistrationOutcome {
  const errors: string[] = [];
  const req = (v: string, label: string) => {
    if (!v?.trim()) errors.push(`${label} é obrigatório.`);
  };
  req(input.name, "Nome completo");
  req(input.birthDate, "Data de nascimento");
  req(input.cpf, "CPF");
  req(input.whatsapp, "WhatsApp");
  req(input.email, "E-mail");
  req(input.address, "Endereço");
  req(input.emergencyName, "Nome do contato de emergência");
  req(input.emergencyPhone, "Telefone do contato de emergência");
  req(input.goal, "Objetivo principal");
  req(input.experience, "Experiência com exercícios");
  req(input.health, 'Lesões/saúde/medicamentos (escreva "Nenhuma" se não houver)');
  req(input.planId, "Plano");
  if (input.email && !/^\S+@\S+\.\S+$/.test(input.email.trim())) errors.push("E-mail inválido.");
  if (!input.acceptTruth) errors.push("É necessário aceitar o termo de veracidade e responsabilidade.");
  if (!input.acceptPrivacy) errors.push("É necessário aceitar o termo de privacidade (LGPD).");
  if (input.isMinor) {
    req(input.guardianName, "Nome do responsável");
    req(input.guardianCpf, "CPF do responsável");
    req(input.guardianRelation, "Parentesco do responsável");
    req(input.guardianPhone, "WhatsApp do responsável");
  }
  if (errors.length) return { status: "ERRO", errors };

  const phone = normalizePhone(input.whatsapp);
  const key = phoneKey(input.whatsapp);
  const dup = existing.find((s) => phoneKey(s.whatsapp) === key);
  if (dup) return { status: "DUPLICADO", existingId: dup.id, note: "WhatsApp já cadastrado: nenhum aluno novo foi criado." };

  const notes: string[] = [];
  let name = cleanName(input.name);
  const sameName = existing.filter((s) => normalizeName(s.name) === normalizeName(name));
  if (sameName.length) {
    name = `${name} (${sameName.length + 1})`;
    notes.push("⚠ Nome repetido com telefone diferente: conferir se é a mesma pessoa.");
  }

  const age = input.birthDate ? ageOn(input.birthDate, today) : null;
  const minor = input.isMinor || (age !== null && age < 18);
  const hasHealthIssue = !NO_HEALTH.test(input.health.trim());
  const plan = suggestedPlan(minor, hasHealthIssue, input.planId);
  if (plan.note) notes.push(plan.note);
  if (minor && !input.isMinor) notes.push("⚠ Data de nascimento indica menor de 18 anos, mas a ficha foi marcada como adulto.");

  if (!isValidCPF(input.cpf)) notes.push("⚠ CPF do aluno com dígito verificador inválido.");
  if (minor && input.guardianCpf && !isValidCPF(input.guardianCpf)) notes.push("⚠ CPF do responsável com dígito verificador inválido.");
  if (!phone.complete) notes.push("⚠ WhatsApp incompleto.");
  if (minor && !input.isMinor && !input.guardianName) notes.push("⚠ Menor sem responsável legal informado: coletar dados do responsável.");

  const userNotes = input.notes.trim();
  const student: Omit<Student, "id"> = {
    name,
    whatsapp: phone.value,
    email: cleanEmail(input.email),
    entryDate: null, // pré-cadastro: o admin confirma a matrícula
    lastPaymentDate: null,
    paymentMethod: null,
    planId: plan.planId,
    channel: input.channel,
    notes: [userNotes, ...notes].filter(Boolean).join(" | "),
    registeredAt: nowISO,
    instagram: cleanSocial(input.instagram),
    tiktok: cleanSocial(input.tiktok),
    goal: input.goal,
    experience: input.experience,
    health: input.health.trim(),
    emergencyName: cleanName(input.emergencyName),
    emergencyPhone: normalizePhone(input.emergencyPhone).value,
    guardianName: minor ? cleanName(input.guardianName) : "",
    guardianRelation: minor ? input.guardianRelation.trim() : "",
    guardianPhone: minor ? normalizePhone(input.guardianPhone).value : "",
    imageConsent: input.imageConsent,
  };
  const priv = {
    cpf: formatCPF(input.cpf),
    birthDate: input.birthDate || null,
    address: input.address.trim(),
    guardianCpf: minor ? formatCPF(input.guardianCpf) : "",
  };
  return { status: "OK", student, priv, notes };
}

export { KIDS_PLAN, ADAPT_PLAN };
