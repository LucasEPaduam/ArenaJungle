import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import { DEFAULT_PLANS, DEFAULT_SETTINGS as ST } from "./defaults";
import {
  billingGroups, buildGroupMessage, buildReactivationMessage, buildRows, familyTargets, listNames, planDeletion, toPayerMap,
} from "./rules";
import type { Payer, Student } from "./types";

const TODAY = "2026-11-30";
const PHONE = "+55 (92) 98111-0001";

const student = (id: string, name: string, planId: string, daysAgo: number, over: Partial<Student> = {}): Student => ({
  id, name, whatsapp: "", email: "", entryDate: addDays(TODAY, -daysAgo), lastPaymentDate: null, paymentMethod: "PIX", planId,
  channel: "INDICAÇÃO", notes: "", registeredAt: `2026-11-0${id.length}T10:00:00Z`, payerId: null, loyaltyAckAt: null, goal: "",
  experience: "", health: "", emergencyName: "", emergencyPhone: "", imageConsent: null, ...over,
});
const marta: Payer = { id: "pm", name: "Marta Souza", whatsapp: PHONE, email: "marta@x.com", createdAt: "" };
const payers = toPayerMap([marta]);
const family = () => [
  student("m", "Marta Souza", "SEMESTRAL 3X", 2, { whatsapp: PHONE, email: "marta@x.com" }),
  student("e", "Enzo Souza", "KIDS", 3, { payerId: "pm", registeredAt: "2026-11-02T10:00:00Z" }),
  student("l", "Lia Souza", "KIDS", 4, { payerId: "pm", registeredAt: "2026-11-03T10:00:00Z" }),
];
const rows = (students: Student[]) => buildRows(students, [], DEFAULT_PLANS, ST, TODAY);
const groups = (students: Student[]) => billingGroups(rows(students), payers, ST);

describe("cobrança agrupada", () => {
  it("(a) a família de exemplo vira um grupo na fase R, com soma, menor vencimento e aviso semestral", () => {
    const [g, ...rest] = groups(family().reverse());
    expect(rest).toEqual([]);
    expect(g.phase).toBe("R");
    expect(g.total).toBe(609.7);
    expect(g.due).toBe(addDays(TODAY, -4)); // entrada da Lia
    expect(g.statusText).toBe("VENCIDO HÁ 4 DIAS");
    expect(g.members.map((m) => m.student.id)).toEqual(["m", "e", "l"]);
    const text = buildGroupMessage(g, ST);
    expect(text).toContain("Olá, Marta!");
    expect(text).toContain("do plano de Marta, Enzo e Lia");
    expect(text).toContain("R$ 609,70");
    expect(text).toContain(ST.messages.semestral);
    expect(text).not.toMatch(/\{[A-Z]+\}/);
  });

  it("(b) irmão que vence em fase diferente não agrupa", () => {
    const list = family();
    list[2] = student("l", "Lia Souza", "KIDS", 0, { payerId: "pm" }); // vence hoje = fase V
    expect(groups(list).map((g) => [g.phase, g.names.join(",")])).toEqual([["R", "Marta,Enzo"], ["V", "Lia"]]);
  });

  it("(c) aluno sem WhatsApp nunca agrupa", () => {
    const list = [student("a", "Ana Lima", "MENSAL 3X", 3), student("b", "Bia Lima", "MENSAL 3X", 3)];
    const g = groups(list);
    expect(g).toHaveLength(2);
    expect(g.every((x) => x.key === "")).toBe(true);
  });

  it("aluno que paga por si: 'do seu plano', sem aviso semestral", () => {
    const [g] = groups([student("a", "Ana Lima", "MENSAL 3X", 3, { whatsapp: "+55 (92) 99000-1111" })]);
    expect(g.selfOnly).toBe(true);
    const text = buildGroupMessage(g, ST);
    expect(text).toContain("do seu plano");
    expect(text).not.toContain(ST.messages.semestral);
  });

  it("um dependente sozinho: nome do pagador e 'do plano de Enzo'", () => {
    const [g] = groups([family()[1]]);
    const text = buildGroupMessage(g, ST);
    expect(text).toContain("Olá, Marta!");
    expect(text).toContain("do plano de Enzo");
  });

  it("(e) {VALOR} é só o número, sem R$", () => {
    const [g] = groups([family()[1]]);
    expect(buildGroupMessage(g, { ...ST, messages: { ...ST.messages, regularize: "[{VALOR}]" } })).toBe("[209,90]");
  });

  it("lista no máximo 6 nomes", () => {
    expect(listNames(["A", "B", "C", "D", "E", "F", "G"])).toBe("A, B, C, D, E e F");
  });

  it("(f) reativação usa {QUEM} e o nome do pagador", () => {
    const [self, kid] = rows([
      student("a", "Ana Lima", "MENSAL 3X", 20, { whatsapp: "+55 (92) 99000-1111" }),
      student("e", "Enzo Souza", "KIDS", 20, { payerId: "pm" }),
    ]);
    expect(buildReactivationMessage(self, payers, ST)).toContain("a falta de você");
    const text = buildReactivationMessage(kid, payers, ST);
    expect(text).toContain("Olá, Marta!");
    expect(text).toContain("a falta de Enzo");
    expect(groups([self.student, kid.student])).toEqual([]); // inativo não entra na cobrança
  });
});

describe("(d) pagamento em família", () => {
  const targets = (students: Student[], st = ST, date = TODAY) =>
    familyTargets(students[0], buildRows(students, [], DEFAULT_PLANS, st, TODAY), payers, st, date).map((s) => s.id);

  it("alcança os demais que vencem junto", () => expect(targets(family())).toEqual(["e", "l"]));
  it("parâmetro desligado", () => expect(targets(family(), { ...ST, familyPayment: false })).toEqual([]));
  it("respeita a tolerância", () => {
    const list = family();
    list[1] = { ...list[1], entryDate: addDays(TODAY, -40), lastPaymentDate: addDays(TODAY, -20) }; // próximo vence depois
    list[2] = { ...list[2], entryDate: addDays(TODAY, -2), lastPaymentDate: null };
    const within = targets(list, { ...ST, advanceToleranceDays: 0 });
    expect(within).toEqual(["l"]);
  });
  it("ignora inativo, pré-cadastro, quem já pagou e quem só entra depois da data", () => {
    const list = family();
    list.push(student("i", "Ivo Souza", "KIDS", 30, { payerId: "pm" }));
    list.push(student("p", "Pia Souza", "KIDS", 0, { payerId: "pm", entryDate: null }));
    list[1] = { ...list[1], lastPaymentDate: TODAY };
    expect(targets(list)).toEqual(["l"]);
    expect(targets(family(), ST, addDays(TODAY, -3))).toEqual(["e", "l"]);
  });
  it("não alcança quem entrou depois da data do pagamento", () => {
    expect(targets(family(), ST, addDays(TODAY, -4))).toEqual(["l"]);
  });
  it("sem WhatsApp não há família", () => {
    expect(targets([student("a", "Ana", "KIDS", 1), student("b", "Bia", "KIDS", 1)])).toEqual([]);
  });
});

describe("exclusão e pagadores", () => {
  const list = family();
  it("bloqueia o pagador-aluno que ainda tem dependentes", () => {
    expect(planDeletion("m", list, [marta]).blocked).toContain("pagador");
  });
  it("pagador-aluno continua após sair o último dependente e some junto com o próprio aluno", () => {
    expect(planDeletion("e", [list[0], list[1]], [marta]).orphanPayerIds).toEqual([]);
    expect(planDeletion("m", [list[0]], [marta])).toEqual({ orphanPayerIds: ["pm"] });
  });
  it("pagador que não treina fica órfão ao sair o último dependente", () => {
    expect(planDeletion("e", [list[1], list[2]], [marta]).orphanPayerIds).toEqual([]);
    expect(planDeletion("e", [list[1]], [marta]).orphanPayerIds).toEqual(["pm"]);
  });
});
