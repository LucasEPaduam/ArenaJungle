/** Manutenção do vínculo aluno x pagador (usada pelo admin e pela área do aluno). */
import type { Repo } from "./repo/types";
import { isOrphanPayer, ownPayers } from "./rules";
import type { Payer, Student } from "./types";

type Contact = Pick<Student, "name" | "whatsapp" | "email">;

/** Só os campos que de fato mudaram. */
const changes = (before: Contact, after: Partial<Contact>): Partial<Contact> =>
  Object.fromEntries((["name", "whatsapp", "email"] as const).filter((k) => after[k] !== undefined && after[k] !== before[k]).map((k) => [k, after[k]]));

/**
 * Quando quem paga por si e por dependentes muda nome, WhatsApp ou e-mail,
 * a linha dele em `payers` acompanha (senão a família deixa de ser cobrada junto).
 * `before` é o aluno como estava antes da mudança.
 */
export async function syncOwnPayer(r: Repo, before: Student, patch: Partial<Contact>) {
  const changed = changes(before, patch);
  if (!Object.keys(changed).length) return;
  for (const p of ownPayers(before, await r.listPayers())) await r.updatePayer(p.id, changed);
}

/** O caminho inverso: editar o pagador atualiza a ficha dele, quando ele também treina. */
export async function syncPayerStudent(r: Repo, before: Payer, patch: Contact) {
  const changed = changes(before, patch);
  if (!Object.keys(changed).length) return;
  for (const s of await r.listStudents()) if (ownPayers(s, [before]).length) await r.updateStudent(s.id, changed);
}

/** Remove o pagador que ficou sem dependentes e não é aluno (ex.: dependente trocou de pagador). */
export async function removeIfOrphan(r: Repo, payerId: string) {
  const [students, payers] = await Promise.all([r.listStudents(), r.listPayers()]);
  const p = payers.find((x) => x.id === payerId);
  if (p && isOrphanPayer(p, students)) await r.deletePayer(p.id);
}
