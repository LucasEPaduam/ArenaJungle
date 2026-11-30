import type { Repo } from "./repo/types";
import { DUPLICATE_NOTE, type Duplicate, type RegistrationOutcome } from "./registration";
import { billingPhone, toPayerMap } from "./rules";
import type { Student } from "./types";

async function logDuplicates(r: Repo, duplicates: Duplicate[], whatsapp: string) {
  for (const d of duplicates) await r.logRegistration({ status: "DUPLICADO", studentId: d.existingId, name: d.name, whatsapp, note: DUPLICATE_NOTE });
}

/**
 * Grava o resultado do cadastro. Não há transação entre as tabelas: se uma etapa falhar,
 * o que já foi criado é desfeito. Um registro em `registrations` por aluno.
 */
export async function saveRegistration(r: Repo, out: Exclude<RegistrationOutcome, { status: "ERRO" }>, whatsapp: string): Promise<Student[]> {
  if (out.status === "DUPLICADO") {
    await logDuplicates(r, out.duplicates, whatsapp);
    return [];
  }
  const created: Student[] = [];
  let newPayerId: string | null = null;
  try {
    let payerId: string | null = null;
    if (out.payer) {
      if ("existingId" in out.payer) payerId = out.payer.existingId;
      else payerId = newPayerId = (await r.createPayer(out.payer.create, out.payer.priv ?? undefined)).id;
    }
    for (const n of out.students)
      created.push(await r.createStudent({ ...n.student, payerId: n.dependent ? payerId : null }, n.priv));
    const payers = toPayerMap(await r.listPayers());
    for (const [i, s] of created.entries())
      await r.logRegistration({ status: "OK", studentId: s.id, name: s.name, whatsapp: billingPhone(s, payers), note: out.students[i].notes.join(" | ") });
    await logDuplicates(r, out.duplicates, whatsapp);
    return created;
  } catch (e) {
    // dependentes primeiro: o pagador-aluno não pode sair enquanto houver quem dependa dele
    for (const s of [...created].reverse()) await r.deleteStudent(s.id).catch(() => {});
    if (newPayerId) await r.deletePayer(newPayerId).catch(() => {});
    throw e;
  }
}
