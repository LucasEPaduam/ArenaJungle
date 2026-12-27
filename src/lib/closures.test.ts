import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { reserveClass } from "./bookingService";
import type { Clock } from "./booking";
import { createClosure, editClosureMessage, previewClosure, reopenClosure } from "./closureService";
import { affectedClasses, closureFor, closureLabel, closureProblem, isDayClosed, overlaps, upcomingClosures, type ClosureInput } from "./closures";
import { coachCanChangeDate, previousClassDay } from "./coach";
import { coachInclude } from "./coachService";
import { DEFAULT_SETTINGS } from "./defaults";
import { memoryRepo as repo } from "./repo/memory";
import type { Closure } from "./types";

vi.mock("server-only", () => ({}));

// 2027-05-12 é quarta-feira; 10:00 = as aulas da manhã já começaram
const TODAY = "2027-05-12";
const NOW: Clock = { date: TODAY, minutes: 10 * 60 };
const ADMIN = "admin@demo";

beforeAll(() => {
  // sempre o repositório em memória, mesmo que a máquina tenha as variáveis do Supabase
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NETLIFY", "");
  vi.stubEnv("DEMO_NOW", `${TODAY}T10:00`);
});
afterAll(() => {
  vi.unstubAllEnvs();
});

const input = (startDate: string, over: Partial<ClosureInput> = {}): ClosureInput => ({ startDate, endDate: startDate, times: null, message: "Feriado", ...over });
const closure = (c: ClosureInput, id = "c1"): Closure => ({ ...c, id, createdAt: "" });
const book = (date: string, time: string, guestName: string, actor: "admin" | "aluno" = "admin") =>
  reserveClass({ actor, actorLabel: ADMIN, date, time, guestName, studentId: null });
const inClass = async (date: string, time: string) => (await repo.listReservations({ from: date, to: date })).filter((x) => x.classTime === time);

describe("regras do fechamento", () => {
  it("dia inteiro fecha todas as aulas; por horário, só as escolhidas", () => {
    const day = [closure(input("2027-05-20"))];
    const some = [closure(input("2027-05-20", { times: ["18:00"] }))];
    expect(closureFor(day, "2027-05-20", "06:15")).toBeTruthy();
    expect(closureFor(day, "2027-05-21", "06:15")).toBeUndefined();
    expect(closureFor(some, "2027-05-20", "18:00")).toBeTruthy();
    expect(closureFor(some, "2027-05-20", "19:00")).toBeUndefined();
    expect(isDayClosed(day, "2027-05-20")).toBe(true);
    expect(isDayClosed(some, "2027-05-20")).toBe(false);
    // no sábado só há o aulão das 09:15: fechar esse horário fecha o dia
    expect(isDayClosed([closure(input("2027-05-22", { times: ["09:15"] }))], "2027-05-22")).toBe(true);
    // domingo não tem aula: não é "dia fechado"
    expect(isDayClosed([closure(input("2027-05-23"))], "2027-05-23")).toBe(false);
  });

  it("período pula o domingo", () => {
    const dates = new Set(affectedClasses(input("2027-05-22", { endDate: "2027-05-24" })).map((c) => c.date));
    expect([...dates]).toEqual(["2027-05-22", "2027-05-24"]);
  });

  it("sobreposição exige dia e horário em comum", () => {
    const a = input("2027-05-20", { times: ["18:00"] });
    expect(overlaps(a, input("2027-05-20"))).toBe(true);
    expect(overlaps(a, input("2027-05-20", { times: ["19:00"] }))).toBe(false);
    expect(overlaps(a, input("2027-05-21"))).toBe(false);
    expect(overlaps(input("2027-05-19", { endDate: "2027-05-21" }), input("2027-05-21"))).toBe(true);
  });

  it("não fecha o passado, aula já iniciada, sobreposto, nem sem mensagem ou acima de 200", () => {
    const problem = (i: ClosureInput, existing: Closure[] = []) => closureProblem(i, NOW, existing);
    expect(problem(input("2027-05-11"))).toMatch(/já passou/);
    expect(problem(input(TODAY))).toMatch(/já começou/);
    expect(problem(input(TODAY, { times: ["06:15"] }))).toMatch(/já começou/);
    expect(problem(input(TODAY, { times: ["18:00"] }))).toBeNull();
    expect(problem(input("2027-05-20"), [closure(input("2027-05-20"))])).toMatch(/Já existe/);
    expect(problem(input("2027-05-20", { endDate: "2027-05-19" }))).toMatch(/data final/);
    expect(problem(input("2027-05-20", { message: "" }))).toMatch(/mensagem/);
    expect(problem(input("2027-05-20", { message: "x".repeat(201) }))).toMatch(/200/);
    expect(problem(input("2027-05-20", { times: [] }))).toMatch(/pelo menos uma aula/);
    expect(problem(input("2027-05-23"))).toMatch(/Não há aulas/);
  });

  it("aviso antecipado: do dia seguinte até o prazo configurado (padrão 7)", () => {
    const list = [TODAY, "2027-05-13", "2027-05-19", "2027-05-20"].map((d) => closure(input(d), d));
    expect(DEFAULT_SETTINGS.closureNoticeDays).toBe(7);
    expect(upcomingClosures(list, TODAY, 7).map((c) => c.id)).toEqual(["2027-05-13", "2027-05-19"]);
    expect(upcomingClosures(list, TODAY, 0)).toEqual([]);
  });

  it("rótulo do período e das aulas", () => {
    expect(closureLabel(input("2027-05-20"))).toBe("Qui, 20/05");
    expect(closureLabel(input("2027-05-20", { endDate: "2027-05-21" }))).toBe("Qui, 20/05 a Sex, 21/05");
    expect(closureLabel(input("2027-05-20", { times: ["18:00", "19:00"] }))).toBe("Qui, 20/05 · aulas das 18:00 e 19:00");
  });

  it("o dia anterior do coach pula dias totalmente fechados, não os parciais", () => {
    const full = [closure(input("2027-05-11"))];
    const partial = [closure(input("2027-05-11", { times: ["18:00"] }))];
    expect(previousClassDay(TODAY, full)).toBe("2027-05-10");
    expect(previousClassDay(TODAY, partial)).toBe("2027-05-11");
    expect(coachCanChangeDate(TODAY, "2027-05-10", full)).toBe(true);
    expect(coachCanChangeDate(TODAY, "2027-05-11", full)).toBe(false);
  });
});

describe("fechar, bloquear e reabrir", () => {
  it("prevê os afetados, cancela só os não confirmados e não grava nada na prévia", async () => {
    const date = "2027-05-13";
    await book(date, "18:00", "Um");
    await book(date, "18:00", "Dois");
    await book(date, "19:00", "Fora");
    const two = (await inClass(date, "18:00")).find((x) => x.guestName === "Dois")!;
    await repo.confirmAttendance(two.id, ADMIN);

    const preview = await previewClosure(input(date, { times: ["18:00"] }));
    expect(preview.problem === null && preview.reservations.map((x) => x.guestName)).toEqual(["Um"]);
    expect((await inClass(date, "18:00")).every((x) => x.status === "reservado")).toBe(true);

    expect((await createClosure(input(date, { times: ["18:00"] }), ADMIN)).ok).toBe(true);
    const made = (await repo.listClosures()).find((c) => c.startDate === date)!;
    const after = await inClass(date, "18:00");
    expect(after.find((x) => x.guestName === "Um")).toMatchObject({ status: "cancelado", closureId: made.id });
    expect(after.find((x) => x.guestName === "Dois")).toMatchObject({ status: "reservado", attendedBy: ADMIN });
    expect((await inClass(date, "19:00"))[0].status).toBe("reservado");
    // recusa sobreposto e a auditoria leva só ids
    expect((await createClosure(input(date), ADMIN)).message).toMatch(/Já existe/);
    expect((await repo.listAudit()).some((a) => a.action === "fechamento.criado" && a.detail === made.id)).toBe(true);
  });

  it("aula fechada bloqueia aluno, admin (mesmo forçando) e coach", async () => {
    const date = "2027-05-13";
    const closed = { ok: false, message: "Aula fechada: Feriado" };
    expect(await book(date, "18:00", "Novo")).toEqual(closed);
    expect(await reserveClass({ actor: "admin", actorLabel: ADMIN, date, time: "18:00", guestName: "Novo", force: true })).toEqual(closed);
    const student = (await repo.listStudents()).find((s) => s.name === "Mariana Costa")!;
    expect(await reserveClass({ actor: "aluno", actorLabel: "aluno:x", date, time: "18:00", studentId: student.id })).toEqual(closed);
    // hoje também é dia do coach
    await createClosure(input(TODAY, { times: ["19:00"] }), ADMIN);
    expect(await coachInclude({ date: TODAY, time: "19:00", studentId: null, guestName: "Novo", actorLabel: "coach:x" })).toEqual(closed);
  });

  it("edita a mensagem, reabre e não restaura os cancelados", async () => {
    const date = "2027-05-14";
    await book(date, "18:00", "Cancelado");
    await createClosure(input(date), ADMIN);
    const made = (await repo.listClosures()).find((c) => c.startDate === date)!;
    expect((await editClosureMessage(made.id, "Recesso", ADMIN)).ok).toBe(true);
    expect((await book(date, "18:00", "Outro")).message).toBe("Aula fechada: Recesso");
    expect((await editClosureMessage(made.id, "", ADMIN)).ok).toBe(false);

    expect((await reopenClosure(made.id, ADMIN)).ok).toBe(true);
    expect((await inClass(date, "18:00"))[0]).toMatchObject({ status: "cancelado", closureId: made.id });
    expect((await book(date, "18:00", "Outro")).ok).toBe(true);
  });
});
