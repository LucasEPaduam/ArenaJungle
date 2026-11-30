/**
 * Quem pode ver o quê na área do aluno/responsável. Funções puras.
 * O acesso vem só de vínculo explícito (o próprio aluno pelo e-mail + alunos com `payer_id` de um
 * pagador com aquele e-mail), nunca de coincidência de WhatsApp: o cadastro é público.
 */
import type { Payer, Student } from "./types";

export interface StudentAccess {
  name: string;
  /** aluno padrão: o próprio, ou o primeiro dependente */
  studentId: string;
  /** todos os alunos que esta sessão pode ver (já matriculados) */
  familyIds: string[];
  /** paga por pelo menos um dependente matriculado */
  isPayer: boolean;
}

export function studentAccess(email: string, own: Student | null, payers: Payer[], students: Student[]): StudentAccess | null {
  const wanted = email.trim().toLowerCase();
  const mine = wanted ? payers.filter((p) => p.email.toLowerCase() === wanted) : [];
  const ids = new Set(mine.map((p) => p.id));
  // Pré-cadastro (sem entrada confirmada) ainda não dá acesso.
  const self = own?.entryDate ? own : null;
  const dependents = students
    .filter((s) => !!s.entryDate && !!s.payerId && ids.has(s.payerId) && s.id !== self?.id)
    .sort((a, b) => (a.registeredAt ?? "").localeCompare(b.registeredAt ?? ""));
  const family = [...(self ? [self] : []), ...dependents];
  if (!family.length) return null;
  const payer = mine.find((p) => dependents.some((s) => s.payerId === p.id));
  return {
    name: self?.name ?? payer!.name,
    studentId: family[0].id,
    familyIds: family.map((s) => s.id),
    isPayer: dependents.length > 0,
  };
}

/** Só aceita ids da própria família; qualquer outro cai no aluno padrão. */
export const resolveStudentId = (access: Pick<StudentAccess, "studentId" | "familyIds">, requested?: string | null) =>
  requested && access.familyIds.includes(requested) ? requested : access.studentId;
