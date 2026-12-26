/**
 * Regras do perfil COACH. Funções PURAS: o que ele pode mudar, em quais dias, e quem pode virar coach.
 */
import { classesOn } from "./booking";
import { addDays } from "./dates";
import type { Repo } from "./repo/types";

/** Último dia anterior a `today` que tem aula na grade. */
export function previousClassDay(today: string): string {
  let day = addDays(today, -1);
  while (!classesOn(day).length) day = addDays(day, -1);
  return day;
}

/** O coach só altera hoje e o último dia anterior com aula. */
export const coachCanChangeDate = (today: string, date: string) => date === today || date === previousClassDay(today);

/** Mudanças de status que o coach pode fazer: marcar e desmarcar falta. Abonar e remover são só do admin. */
export const COACH_CHANGES = ["faltou", "presente"] as const;
export type CoachChange = (typeof COACH_CHANGES)[number];
export const isCoachChange = (value: string): value is CoachChange => (COACH_CHANGES as readonly string[]).includes(value);

type Lookup = Pick<Repo, "findCoachByEmail" | "findStudentByEmail" | "findPayersByEmail">;

/** Por que não dá para incluir este coach, ou null se pode. `email` já em minúsculas. */
export async function coachProblem(name: string, email: string, admins: string[], r: Lookup): Promise<string | null> {
  if (!name) return "Informe o nome do coach.";
  if (!/^\S+@\S+\.\S+$/.test(email)) return "Informe um e-mail válido.";
  if (admins.includes(email)) return "Este e-mail é de um administrador.";
  if (await r.findCoachByEmail(email)) return "Este e-mail já é de um coach.";
  if (await r.findStudentByEmail(email)) return "Este e-mail é de um aluno. O coach precisa de um e-mail próprio.";
  if ((await r.findPayersByEmail(email)).length) return "Este e-mail é de um responsável pelo pagamento. O coach precisa de um e-mail próprio.";
  return null;
}
