import { describe, expect, it } from "vitest";
import { addMonths, parseDateInput } from "./dates";
import { DEFAULT_PLANS, DEFAULT_SETTINGS as ST } from "./defaults";
import { processRegistration } from "./registration";
import { buildMessage, computeDue, computeStudent, decidePayment, planCharge } from "./rules";
import type { Payment, Student } from "./types";
import { cleanName, cleanSocial, isValidCPF, normalizePhone } from "./validators";

const plan = (id: string) => DEFAULT_PLANS.find((p) => p.id === id)!;
const base: Student = {
  id: "1", name: "Ana Souza", whatsapp: "+55 (92) 98156-2927", email: "a@a.com", entryDate: "2026-01-05", lastPaymentDate: null,
  paymentMethod: "PIX", planId: "MENSAL 3X", channel: "INDICAÇÃO", notes: "", registeredAt: null, instagram: "", tiktok: "", goal: "", experience: "",
  health: "", emergencyName: "", emergencyPhone: "", guardianName: "", guardianRelation: "", guardianPhone: "", imageConsent: null,
};

describe("vencimento", () => {
  it("sem pagamento vence na entrada", () => expect(computeDue("2026-01-05", null, 1, 10).due).toBe("2026-01-05"));
  it("pagamento na entrada -> próximo mês, mesmo dia", () => expect(computeDue("2026-01-05", "2026-01-05", 1, 10).due).toBe("2026-02-05"));
  it("pagar antecipado (até 10 dias) não muda o dia", () => {
    expect(computeDue("2026-01-05", "2026-01-26", 1, 10).due).toBe("2026-03-05"); // 10 dias antes de 05/02 = aceito
    expect(computeDue("2026-01-05", "2026-01-25", 1, 10).due).toBe("2026-02-05"); // 11 dias antes = não cobre
  });
  it("semestral avança 6 meses", () => expect(computeDue("2026-01-05", "2026-01-05", 6, 10).due).toBe("2026-07-05"));
  it("pagamento anterior à entrada = conferir", () => expect(computeDue("2026-01-05", "2026-01-01", 1, 10)).toEqual({ due: null, flag: "check" }));
  it("sem entrada = pré-cadastro", () => expect(computeDue(null, null, 1, 10)).toEqual({ due: null, flag: "pre" }));
  it("dia 31 ajusta ao fim do mês sem acumular erro", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-01-31", 2)).toBe("2026-03-31");
  });
});

describe("status e mensagens", () => {
  const at = (last: string | null, today: string, over: Partial<Student> = {}) =>
    computeStudent({ ...base, lastPaymentDate: last, ...over }, plan(over.planId ?? "MENSAL 3X"), ST, today);
  it("restam n dias / lembrete", () => {
    const d = at("2026-01-05", "2026-02-02");
    expect(d.statusText).toBe("RESTAM 3 DIAS"); expect(d.message).toBe(1); expect(d.paid).toBe("PAGO"); expect(d.statusKind).toBe("soon");
  });
  it("vence hoje por Pix = msg 2; recepção = msg 3", () => {
    expect(at("2026-01-05", "2026-02-05").message).toBe(2);
    expect(at("2026-01-05", "2026-02-05", { paymentMethod: "DINHEIRO" }).message).toBe(3);
    expect(at("2026-01-05", "2026-02-05").paid).toBe("NÃO PAGO");
  });
  it("atraso 2 a 5 dias = regularize; >5 = inativo", () => {
    expect(at("2026-01-05", "2026-02-07").message).toBe(4);
    expect(at("2026-01-05", "2026-02-10").situation).toBe("ATIVO");
    const i = at("2026-01-05", "2026-02-11");
    expect(i.situation).toBe("INATIVO"); expect(i.statusText).toBe("VENCIDO HÁ 6 DIAS"); expect(i.message).toBe(5);
  });
  it("pré-cadastro e conferir", () => {
    expect(at(null, "2026-02-01", { entryDate: null }).statusText).toBe("⏳ AGUARDANDO MATRÍCULA");
    expect(at("2026-01-01", "2026-02-01").statusText).toBe("⚠ CONFERIR DATAS");
  });
  it("valor semestral = mensal x 6", () => {
    expect(planCharge(plan("SEMESTRAL 3X"))).toBe(1139.4);
    expect(planCharge(plan("SEMESTRAL 5X"))).toBe(1259.4);
  });
  it("monta mensagem com variáveis", () => {
    const d = at("2026-01-05", "2026-02-03");
    const m = buildMessage(1, base, d, { ...ST, pixKey: "chave" }, (x) => x ?? "");
    expect(m).toContain("Ana"); expect(m).not.toContain("{");
  });
});

describe("pagamentos", () => {
  const pay = (date: string, fee = 0): Payment => ({ id: "p" + date, studentId: "1", date, method: "PIX", planId: "MENSAL 3X", planValue: 199.9, enrollmentFee: fee, total: 199.9 + fee, month: "x", createdAt: date });
  it("primeiro pagamento inclui taxa de matrícula", () => {
    const r = decidePayment([], base, plan("MENSAL 3X"), ST, { date: "2026-01-05", method: "PIX" });
    expect(r.action).toBe("insert");
    if (r.action === "insert") { expect(r.payment.enrollmentFee).toBe(30); expect(r.payment.total).toBe(229.9); }
  });
  it("segundo pagamento (>=15 dias) insere sem taxa", () => {
    const r = decidePayment([pay("2026-01-05", 30)], base, plan("MENSAL 3X"), ST, { date: "2026-02-05", method: "PIX" });
    expect(r.action).toBe("insert");
    if (r.action === "insert") expect(r.payment.enrollmentFee).toBe(0);
  });
  it("data a menos de 15 dias ou anterior = correção, sem duplicar", () => {
    const a = decidePayment([pay("2026-01-05", 30)], base, plan("MENSAL 3X"), ST, { date: "2026-01-10", method: "DINHEIRO" });
    expect(a.action).toBe("update");
    if (a.action === "update") expect(a.patch.total).toBe(229.9); // mantém a taxa da linha
    expect(decidePayment([pay("2026-02-05")], base, plan("MENSAL 3X"), ST, { date: "2026-01-20", method: "PIX" }).action).toBe("update");
  });
});

describe("entrada de dados", () => {
  const today = "2026-11-28";
  it("datas", () => {
    expect(parseDateInput("5", today)).toBe("2026-11-05");
    expect(parseDateInput("0503", today)).toBe("2026-03-05");
    expect(parseDateInput("050326", today)).toBe("2026-03-05");
    expect(parseDateInput("05032026", today)).toBe("2026-03-05");
    expect(parseDateInput("5/3/26", today)).toBe("2026-03-05");
    expect(parseDateInput("31/02/2026", today)).toBeNull();
    expect(parseDateInput("05/03/1999", today)).toBeNull();
  });
  it("whatsapp", () => {
    expect(normalizePhone("92981562927")).toEqual({ value: "+55 (92) 98156-2927", complete: true });
    expect(normalizePhone("+55 92 98156-2927").value).toBe("+55 (92) 98156-2927");
    expect(normalizePhone("9298156").complete).toBe(false);
  });
  it("cpf, nome e redes", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("111.111.111-11")).toBe(false);
    expect(cleanName("MARIA DA SILVA")).toBe("Maria da Silva");
    expect(cleanName("João Pedro")).toBe("João Pedro");
    expect(cleanSocial("https://instagram.com/Arena.Jungle/")).toBe("@arena.jungle");
  });
});

describe("cadastro online", () => {
  const input = {
    name: "CARLOS LIMA", birthDate: "1995-04-10", cpf: "529.982.247-25", whatsapp: "92999990000", email: "Carlos@X.com", address: "Rua A, 1",
    instagram: "", tiktok: "", channel: "REDES SOCIAIS" as const, emergencyName: "Ana", emergencyPhone: "92988880000", goal: "Emagrecimento",
    experience: "Nunca treinei", health: "Nenhuma", isMinor: false, guardianName: "", guardianCpf: "", guardianRelation: "", guardianPhone: "",
    planId: "MENSAL 3X", notes: "", acceptTruth: true, acceptPrivacy: true, imageConsent: true,
  };
  const run = (o = {}, ex: Student[] = []) => processRegistration({ ...input, ...o }, ex, "2026-11-28", "2026-11-28T10:00:00Z");
  it("cria pré-cadastro limpo", () => {
    const r = run(); expect(r.status).toBe("OK");
    if (r.status === "OK") { expect(r.student.name).toBe("Carlos Lima"); expect(r.student.email).toBe("carlos@x.com"); expect(r.student.entryDate).toBeNull(); expect(r.notes).toEqual([]); }
  });
  it("duplicado por whatsapp", () => expect(run({}, [{ ...base, whatsapp: "+55 (92) 99999-0000" }]).status).toBe("DUPLICADO"));
  it("nome repetido vira (2)", () => {
    const r = run({}, [{ ...base, name: "Carlos Lima", whatsapp: "+55 (92) 91111-1111" }]);
    if (r.status === "OK") expect(r.student.name).toBe("Carlos Lima (2)"); else throw new Error("esperava OK");
  });
  it("menor de idade recebe KIDS", () => {
    const r = run({ birthDate: "2014-01-01", guardianName: "Mãe", guardianCpf: "529.982.247-25", guardianRelation: "Mãe", guardianPhone: "92977770000" });
    if (r.status === "OK") { expect(r.student.planId).toBe("KIDS"); expect(r.student.notes).toContain("menor"); } else throw new Error("esperava OK");
  });
  it("lesão sugere ADAPT+; CPF inválido gera aviso; aceite ausente é erro", () => {
    const r = run({ health: "Hérnia de disco", cpf: "111.111.111-11" });
    if (r.status === "OK") { expect(r.student.notes).toContain("ADAPT+"); expect(r.student.notes).toContain("CPF"); } else throw new Error("esperava OK");
    expect(run({ acceptPrivacy: false }).status).toBe("ERRO");
  });
});
