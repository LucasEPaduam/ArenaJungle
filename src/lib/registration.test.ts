import { describe, expect, it } from "vitest";
import { DEFAULT_PLANS } from "./defaults";
import { processRegistration, type DependentInput, type RegistrationContext, type RegistrationInput } from "./registration";
import { memoryRepo } from "./repo/memory";
import { saveRegistration } from "./saveRegistration";
import type { Payer, Student } from "./types";

const TODAY = "2026-11-30";
const NOW = "2026-11-30T10:00:00Z";
const CPF = "529.982.247-25";

const self = { goal: "Emagrecimento", experience: "Nunca treinei", health: "Nenhuma", planId: "MENSAL 3X", loyaltyAck: false };
const kid = (name: string, over: Partial<DependentInput> = {}): DependentInput => ({
  name, birthDate: "2015-01-01", cpf: CPF, health: "nenhuma", planId: "KIDS", loyaltyAck: false, ...over,
});
const input: RegistrationInput = {
  name: "CARLOS LIMA", birthDate: "1990-04-10", cpf: CPF, whatsapp: "92999990000", email: "Carlos@X.com", address: "Rua A, 1",
  channel: "REDES SOCIAIS", emergencyName: "Ana", emergencyPhone: "92988880000", self, dependents: [], notes: "",
  acceptTruth: true, acceptPrivacy: true, imageConsent: true,
};
const existing = (name: string, whatsapp: string): Student => ({
  id: "x", name, whatsapp, email: "", entryDate: null, lastPaymentDate: null, paymentMethod: null, planId: "MENSAL 3X",
  channel: "OUTRO", notes: "", registeredAt: null, payerId: null, loyaltyAckAt: null, goal: "", experience: "", health: "",
  emergencyName: "", emergencyPhone: "", imageConsent: null,
});
const run = (o: Partial<RegistrationInput> = {}, ctx: Partial<RegistrationContext> = {}) =>
  processRegistration({ ...input, ...o }, { students: [], payers: [], plans: DEFAULT_PLANS, ...ctx }, TODAY, NOW);
const ok = (o: Partial<RegistrationInput> = {}, ctx: Partial<RegistrationContext> = {}) => {
  const r = run(o, ctx);
  if (r.status !== "OK") throw new Error(`esperava OK: ${JSON.stringify(r)}`);
  return r;
};

describe("(g) cadastro online", () => {
  it("só quem preencheu: sem pagador", () => {
    const r = ok();
    expect(r.payer).toBeNull();
    expect(r.students).toHaveLength(1);
    const { student, priv, notes } = r.students[0];
    expect(student.name).toBe("Carlos Lima");
    expect(student.email).toBe("carlos@x.com");
    expect(student.entryDate).toBeNull();
    expect(priv.cpf).toBe(CPF);
    expect(notes).toEqual([]);
  });

  it("somente dependentes: cria pagador com dados sensíveis próprios e alunos sem contato", () => {
    const r = ok({ self: null, dependents: [kid("Enzo Lima"), kid("Lia Lima")], notes: "alergia" });
    expect(r.payer).toMatchObject({ create: { name: "Carlos Lima", email: "carlos@x.com" }, priv: { cpf: CPF, address: "Rua A, 1" } });
    expect(r.students.map((s) => [s.dependent, s.student.whatsapp, s.student.email])).toEqual([[true, "", ""], [true, "", ""]]);
    expect(r.students[0].student.notes).toBe("alergia");
    expect(r.students[1].student.notes).toBe("");
    expect(r.students[1].student.health).toBe("Nenhuma");
    expect(r.students[1].student.emergencyName).toBe("Ana");
    expect(r.students[0].priv.address).toBe("");
  });

  it("eu + 2 dependentes: sensível do pagador fica no aluno", () => {
    const r = ok({ dependents: [kid("Enzo Lima"), kid("Lia Lima")] });
    expect(r.students.map((s) => s.dependent)).toEqual([false, true, true]);
    expect(r.payer).toMatchObject({ priv: null });
  });

  it("menor recebe KIDS com aviso; quem preenche menor exige responsável", () => {
    const r = ok({ dependents: [kid("Enzo", { planId: "MENSAL 3X" })] });
    expect(r.students[1].student.planId).toBe("KIDS");
    expect(r.students[1].student.notes).toContain("Menor de 18");
    const minor = ok({ birthDate: "2012-01-01" });
    expect(minor.students[0].student.planId).toBe("KIDS");
    expect(minor.students[0].student.notes).toContain("responsável legal");
  });

  it("adulto com KIDS e lesão geram avisos", () => {
    const r = ok({ self: { ...self, planId: "KIDS", health: "No" } });
    expect(r.students[0].student.notes).toContain("Kids escolhido");
    expect(r.students[0].student.health).toBe("Nenhuma");
    expect(ok({ self: { ...self, health: "Hérnia de disco" } }).students[0].student.notes).toContain("ADAPT+");
  });

  it("semestral sem 'li e estou ciente' é erro; com ciência registra a data", () => {
    const semestral = { ...self, planId: "SEMESTRAL 3X" };
    expect(run({ self: semestral }).status).toBe("ERRO");
    expect(run({ dependents: [kid("Rui", { birthDate: "2000-01-01", planId: "SEMESTRAL 5X" })] }).status).toBe("ERRO");
    expect(ok({ self: { ...semestral, loyaltyAck: true } }).students[0].student.loyaltyAckAt).toBe(NOW);
    // menor vira KIDS: não há o que aceitar
    expect(run({ self: null, dependents: [kid("Enzo", { planId: "SEMESTRAL 3X" })] }).status).toBe("OK");
  });

  it("campos obrigatórios, termos e limite de dependentes", () => {
    expect(run({ acceptPrivacy: false }).status).toBe("ERRO");
    expect(run({ self: null }).status).toBe("ERRO");
    expect(run({ dependents: [kid("A", { cpf: "" })] }).status).toBe("ERRO");
    expect(run({ dependents: ["A", "B", "C", "D", "E"].map((n) => kid(n)) }).status).toBe("ERRO");
  });

  it("duplicado parcial: ignora o repetido e cria os demais", () => {
    const students = [existing("Carlos Lima", "+55 (92) 99999-0000")];
    const r = ok({ dependents: [kid("Enzo Lima")] }, { students });
    expect(r.duplicates.map((d) => d.name)).toEqual(["Carlos Lima"]);
    expect(r.students.map((s) => s.student.name)).toEqual(["Enzo Lima"]);
    expect(r.payer).toMatchObject({ priv: null }); // já é aluno: não duplica dados sensíveis
    expect(run({}, { students }).status).toBe("DUPLICADO");
  });

  it("mesmo WhatsApp com outro nome não é duplicado", () => {
    expect(run({}, { students: [existing("Maria Lima", "+55 (92) 99999-0000")] }).status).toBe("OK");
  });

  it("nome repetido com outro telefone vira (2)", () => {
    const r = ok({}, { students: [existing("Carlos Lima", "+55 (92) 91111-1111")] });
    expect(r.students[0].student.name).toBe("Carlos Lima (2)");
    expect(r.students[0].student.notes).toContain("repetido");
  });

  it("reaproveita o pagador do mesmo WhatsApp sem alterá-lo e avisa se os dados diferem", () => {
    const payer: Payer = { id: "p1", name: "Outra Pessoa", whatsapp: "+55 (92) 99999-0000", email: "o@x.com", createdAt: "" };
    const r = ok({ self: null, dependents: [kid("Enzo")] }, { payers: [payer] });
    expect(r.payer).toEqual({ existingId: "p1" });
    expect(r.students[0].student.notes).toContain("Já existe pagador");
    const same = ok({ self: null, dependents: [kid("Enzo")] }, { payers: [{ ...payer, name: "Carlos Lima", email: "carlos@x.com" }] });
    expect(same.students[0].student.notes).toBe("");
  });

  it("grava pagador, alunos e um registro por aluno", async () => {
    const out = ok({ self: null, whatsapp: "92955554444", dependents: [kid("Gravado Um"), kid("Gravado Dois")] });
    const created = await saveRegistration(memoryRepo, out, "+55 (92) 95555-4444");
    expect(created).toHaveLength(2);
    expect(created[0].payerId).toBeTruthy();
    expect((await memoryRepo.getPayerPrivate(created[0].payerId!))?.cpf).toBe(CPF);
    const logs = (await memoryRepo.listRegistrations()).filter((l) => l.name.startsWith("Gravado"));
    expect(logs.map((l) => l.whatsapp)).toEqual(["+55 (92) 95555-4444", "+55 (92) 95555-4444"]);
    // excluir os dois remove o pagador que não treina
    for (const s of created) await memoryRepo.deleteStudent(s.id);
    expect((await memoryRepo.listPayers()).some((p) => p.id === created[0].payerId)).toBe(false);
    expect(await memoryRepo.getPayerPrivate(created[0].payerId!)).toBeNull();
  });
});
