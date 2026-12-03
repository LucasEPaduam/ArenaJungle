import { describe, expect, it } from "vitest";
import type { BookRequest } from "../booking";
import { memoryRepo as repo } from "./memory";

// 2027-03-01 é segunda-feira, bem depois das reservas de exemplo do modo demo
const req = (over: Partial<BookRequest>): BookRequest => ({
  studentId: null, guestName: "Visitante", classDate: "2027-03-01", classTime: "06:15", modality: "Cross Training", origin: "admin",
  capacity: 12, dailyLimit: 1, weeklyLimit: 3, weeklyExempt: ["Jungle Aulão"], ...over,
});

describe("reservas (repositório em memória)", () => {
  it("acessos simultâneos nunca passam de 12 vagas", async () => {
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => repo.createReservation(req({ guestName: `V${i}`, classTime: "07:15" }))));
    expect(results.filter((r) => r.ok)).toHaveLength(12);
    expect(results.filter((r) => !r.ok && r.code === "cheia")).toHaveLength(18);
  });

  it("o mesmo aluno não reserva a mesma aula duas vezes, mesmo em cliques simultâneos", async () => {
    const [a] = await repo.listStudents();
    const results = await Promise.all([1, 2, 3].map(() => repo.createReservation(req({ studentId: a.id, guestName: null, classDate: "2027-03-02", dailyLimit: null, weeklyLimit: null }))));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === "duplicada")).toHaveLength(2);
  });

  it("limite diário vale entre aulas diferentes pedidas ao mesmo tempo", async () => {
    const [, b] = await repo.listStudents();
    const results = await Promise.all(["06:15", "07:15", "08:15"].map((classTime) =>
      repo.createReservation(req({ studentId: b.id, guestName: null, classDate: "2027-03-03", classTime, weeklyLimit: 5 }))));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("limite semanal vale pela semana da aula (segunda a domingo)", async () => {
    const [, , c] = await repo.listStudents();
    const days = ["2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11"];
    const results = [];
    for (const classDate of days) results.push(await repo.createReservation(req({ studentId: c.id, guestName: null, classDate, weeklyLimit: 3 })));
    expect(results.map((r) => r.ok)).toEqual([true, true, true, false]);
    // a semana seguinte é outra conta
    expect((await repo.createReservation(req({ studentId: c.id, guestName: null, classDate: "2027-03-15", weeklyLimit: 3 }))).ok).toBe(true);
  });

  it("sem limites (admin confirmou) ignora diário e semanal, mas nunca a capacidade", async () => {
    const [, , , d] = await repo.listStudents();
    const free = { studentId: d.id, guestName: null, classDate: "2027-03-22", dailyLimit: null, weeklyLimit: null } as const;
    expect((await repo.createReservation(req({ ...free, classTime: "06:15" }))).ok).toBe(true);
    expect((await repo.createReservation(req({ ...free, classTime: "07:15" }))).ok).toBe(true);
    const full = await repo.createReservation(req({ ...free, classTime: "08:15", capacity: 0 }));
    expect(full).toEqual({ ok: false, code: "cheia" });
  });

  it("cancelar libera a vaga e permite reservar de novo; status só muda a partir do esperado", async () => {
    const [, , , , e] = await repo.listStudents();
    const first = await repo.createReservation(req({ studentId: e.id, guestName: null, classDate: "2027-03-29", capacity: 1 }));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect((await repo.createReservation(req({ guestName: "Outro", classDate: "2027-03-29", capacity: 1 }))).ok).toBe(false);
    expect(await repo.changeReservationStatus(first.reservation.id, ["reservado"], "cancelado")).toBe(true);
    expect(await repo.changeReservationStatus(first.reservation.id, ["reservado"], "cancelado")).toBe(false);
    expect((await repo.createReservation(req({ studentId: e.id, guestName: null, classDate: "2027-03-29", capacity: 1 }))).ok).toBe(true);
  });

  it("aulão não conta no limite semanal nem é barrado por ele", async () => {
    const s = (await repo.listStudents())[5];
    const book = (classDate: string, modality = "Cross Training", classTime = "06:15") =>
      repo.createReservation(req({ studentId: s.id, guestName: null, classDate, classTime, modality, weeklyLimit: 2 }));
    expect((await book("2027-05-15", "Jungle Aulão", "09:15")).ok).toBe(true); // sábado: não gasta a semana
    expect((await book("2027-05-10")).ok).toBe(true);
    expect((await book("2027-05-11")).ok).toBe(true);
    expect(await book("2027-05-12")).toEqual({ ok: false, code: "limite_semanal" });
    expect((await book("2027-05-14", "Jungle Aulão", "09:15")).ok).toBe(true); // liberado com o limite atingido
    expect(await book("2027-05-14", "Cross Training", "07:15")).toEqual({ ok: false, code: "limite_diario" }); // o diário vale
  });

  it("falta conta nos limites; abonada não conta, mas segue registrada e ocupando a vaga", async () => {
    const s = (await repo.listStudents())[6];
    const base = { studentId: s.id, guestName: null, weeklyLimit: 1 };
    const first = await repo.createReservation(req({ ...base, classDate: "2027-05-17" }));
    if (!first.ok) throw new Error("deveria fazer check-in");
    const { id } = first.reservation;
    await repo.changeReservationStatus(id, ["reservado"], "faltou");
    expect(await repo.createReservation(req({ ...base, classDate: "2027-05-18" }))).toEqual({ ok: false, code: "limite_semanal" });
    await repo.changeReservationStatus(id, ["faltou"], "falta_abonada");
    expect((await repo.createReservation(req({ ...base, classDate: "2027-05-17", classTime: "07:15" }))).ok).toBe(true);
    expect((await repo.getReservation(id))?.status).toBe("falta_abonada");
    expect(await repo.createReservation(req({ ...base, classDate: "2027-05-17", dailyLimit: null, weeklyLimit: null }))).toEqual({ ok: false, code: "duplicada" });
    expect(await repo.createReservation(req({ guestName: "Outro", classDate: "2027-05-17", capacity: 1 }))).toEqual({ ok: false, code: "cheia" });
  });

  it("troca de horário no mesmo dia: cancelar ou remover libera o check-in do dia, inclusive para a mesma aula", async () => {
    const s = (await repo.listStudents())[8];
    const book = (classTime: string) => repo.createReservation(req({ studentId: s.id, guestName: null, classDate: "2027-05-24", classTime }));
    const first = await book("06:15");
    if (!first.ok) throw new Error("deveria fazer check-in");
    expect(await book("07:15")).toEqual({ ok: false, code: "limite_diario" });
    await repo.changeReservationStatus(first.reservation.id, ["reservado"], "cancelado");
    const second = await book("07:15");
    if (!second.ok) throw new Error("deveria trocar");
    await repo.changeReservationStatus(second.reservation.id, ["reservado"], "removido");
    expect((await book("06:15")).ok).toBe(true);
  });

  it("excluir o aluno (LGPD) exclui as reservas dele e mantém as dos outros", async () => {
    const students = await repo.listStudents();
    const victim = students.find((s) => s.name === "Mariana Costa")!;
    const other = students.find((s) => s.name === "Rafael Souza")!;
    for (const id of [victim.id, other.id]) await repo.createReservation(req({ studentId: id, guestName: null, classDate: "2027-04-05", dailyLimit: null, weeklyLimit: null }));
    await repo.deleteStudent(victim.id);
    const left = await repo.listReservations({ from: "2027-04-05", to: "2027-04-05" });
    expect(left.some((r) => r.studentId === victim.id)).toBe(false);
    expect(left.some((r) => r.studentId === other.id)).toBe(true);
  });
});
