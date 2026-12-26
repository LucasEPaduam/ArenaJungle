import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { destinationFor, identify, processPasswordRequest } from "./auth";
import { classesOn } from "./booking";
import { coachCanChangeDate, coachProblem, isCoachChange, previousClassDay } from "./coach";
import { coachChange, coachConfirmAll, coachInclude, coachPresence, COACH_ADMIN_ONLY, COACH_DATE_DENIED } from "./coachService";
import { memoryRepo as repo } from "./repo/memory";

vi.mock("server-only", () => ({}));

// 2027-03-10 é quarta-feira; a hora simulada é depois da última aula do dia
const TODAY = "2027-03-10";
const YESTERDAY = "2027-03-09";
const OLD = "2027-03-05";
const ACTOR = "coach:teste";

beforeAll(() => {
  // sempre o repositório em memória, mesmo que a máquina tenha as variáveis do Supabase
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NETLIFY", "");
  vi.stubEnv("DEMO_NOW", `${TODAY}T22:00`);
});
afterAll(() => {
  vi.unstubAllEnvs();
});

const admins = ["dono@x.com"];
const emailOf = async (name: string) => (await repo.listStudents()).find((s) => s.name === name)!;
const firstClass = (date: string) => classesOn(date)[0].time;
const inClass = async (date: string, time: string) => (await repo.listReservations({ from: date, to: date })).filter((x) => x.classTime === time);
const oldReservation = async () => {
  const out = await repo.createReservation({
    studentId: null, guestName: "Antigo", classDate: OLD, classTime: firstClass(OLD), modality: "Cross Training", origin: "admin",
    capacity: 12, dailyLimit: null, weeklyLimit: null, weeklyExempt: [],
  });
  if (!out.ok) throw new Error("deveria fazer check-in");
  return out.reservation;
};

describe("perfil coach no login", () => {
  it("o coach entra como coach e vai para /coach", async () => {
    const session = await identify("coach@exemplo.com", admins, repo);
    expect(session?.role).toBe("coach");
    expect(destinationFor(session)).toBe("/coach");
  });

  it("prioridade: admin > coach > aluno", async () => {
    const student = await emailOf("Mariana Costa");
    expect((await identify(student.email, admins, repo))?.role).toBe("student");
    const coach = await repo.createCoach({ name: "Também aluno", email: student.email });
    expect((await identify(student.email, admins, repo))?.role).toBe("coach");
    expect((await identify(student.email, [student.email], repo))?.role).toBe("admin");
    await repo.deleteCoach(coach.id);
  });

  it("remover o coach corta o acesso na hora", async () => {
    const coach = await repo.createCoach({ name: "Passageiro", email: "Passageiro@X.com" });
    expect((await identify("passageiro@x.com", admins, repo))?.role).toBe("coach");
    await repo.deleteCoach(coach.id);
    expect(await identify("passageiro@x.com", admins, repo)).toBeNull();
  });

  it("sem a tabela de coaches, admin e alunos continuam entrando", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { ...repo, findCoachByEmail: async () => { throw new Error('relation "coaches" does not exist'); } };
    const student = await emailOf("Mariana Costa");
    expect((await identify("dono@x.com", admins, broken))?.role).toBe("admin");
    expect((await identify(student.email, admins, broken))?.role).toBe("student");
    log.mockRestore();
  });

  it("o coach usa o mesmo primeiro acesso", async () => {
    const sendRecovery = vi.fn(async () => {});
    await processPasswordRequest("coach@exemplo.com", {
      hasAccess: async (e) => (await identify(e, admins, repo)) !== null,
      ensureUser: async () => {},
      sendRecovery,
    });
    expect(sendRecovery).toHaveBeenCalledWith("coach@exemplo.com");
  });
});

describe("quem pode ser coach", () => {
  it("recusa e-mail de admin, coach, aluno ou pagador", async () => {
    expect(await coachProblem("Novo", "dono@x.com", admins, repo)).toMatch(/administrador/);
    expect(await coachProblem("Novo", "coach@exemplo.com", admins, repo)).toMatch(/coach/);
    expect(await coachProblem("Novo", (await emailOf("Mariana Costa")).email, admins, repo)).toMatch(/aluno/);
    expect(await coachProblem("Novo", "paula@exemplo.com", admins, repo)).toMatch(/pagamento/);
    expect(await coachProblem("", "novo@x.com", admins, repo)).toMatch(/nome/);
    expect(await coachProblem("Novo", "novo", admins, repo)).toMatch(/e-mail válido/);
    expect(await coachProblem("Novo", "novo@x.com", admins, repo)).toBeNull();
  });
});

describe("dias que o coach pode alterar", () => {
  it("hoje e o último dia anterior com aula (domingo não tem)", () => {
    expect(previousClassDay(TODAY)).toBe(YESTERDAY);
    expect(previousClassDay("2027-03-08")).toBe("2027-03-06"); // segunda volta ao sábado
    expect(previousClassDay("2027-03-07")).toBe("2027-03-06");
    expect(coachCanChangeDate(TODAY, TODAY)).toBe(true);
    expect(coachCanChangeDate(TODAY, YESTERDAY)).toBe(true);
    expect(coachCanChangeDate(TODAY, "2027-03-08")).toBe(false);
    expect(coachCanChangeDate(TODAY, "2027-03-11")).toBe(false);
  });

  it("o servidor recusa outros dias em todas as ações", async () => {
    const x = await oldReservation();
    const denied = { ok: false, message: COACH_DATE_DENIED };
    expect(await coachPresence(x, "confirmar", ACTOR)).toEqual(denied);
    expect(await coachPresence(x, "desfazer", ACTOR)).toEqual(denied);
    expect(await coachConfirmAll(OLD, x.classTime, ACTOR)).toEqual(denied);
    expect(await coachChange(x, "faltou", ACTOR)).toEqual(denied);
    expect(await coachInclude({ date: OLD, time: x.classTime, studentId: null, guestName: "Outro", actorLabel: ACTOR })).toEqual(denied);
    expect(await repo.getReservation(x.id)).toMatchObject({ status: "reservado" });
    expect(await inClass(OLD, x.classTime)).toHaveLength(1);
  });
});

describe("permissões do coach", () => {
  it("inclui visitante, confirma, desfaz, confirma todos, marca e desmarca falta", async () => {
    for (const date of [TODAY, YESTERDAY]) {
      const time = firstClass(date);
      expect((await coachInclude({ date, time, studentId: null, guestName: "Visitante do coach", actorLabel: ACTOR })).ok).toBe(true);
      const get = async () => (await inClass(date, time)).find((x) => x.guestName === "Visitante do coach")!;
      expect((await coachPresence(await get(), "confirmar", ACTOR)).ok).toBe(true);
      expect((await get()).attendedBy).toBe(ACTOR);
      expect((await coachPresence(await get(), "desfazer", ACTOR)).ok).toBe(true);
      expect((await coachConfirmAll(date, time, ACTOR)).ok).toBe(true);
      expect((await coachChange(await get(), "faltou", ACTOR)).ok).toBe(true);
      expect((await get()).status).toBe("faltou");
      expect((await coachChange(await get(), "presente", ACTOR)).ok).toBe(true);
      expect((await get()).status).toBe("reservado");
    }
  });

  it("não abona, não desfaz abono e não remove", async () => {
    const time = firstClass(TODAY);
    const x = (await inClass(TODAY, time))[0];
    for (const change of ["abonar", "desfazer_abono", "remover", "outra"]) {
      expect(isCoachChange(change)).toBe(false);
      expect(await coachChange(x, change, ACTOR)).toEqual({ ok: false, message: COACH_ADMIN_ONLY });
    }
    expect((await repo.getReservation(x.id))!.status).toBe("reservado");
  });

  it("inclui aluno sem restrição; com plano vencido não inclui nem força", async () => {
    // última aula do dia: os dados de exemplo não põem ninguém nela
    const time = classesOn(YESTERDAY).at(-1)!.time;
    const include = async (name: string) =>
      coachInclude({ date: YESTERDAY, time, studentId: (await emailOf(name)).id, guestName: "", actorLabel: ACTOR });
    expect((await include("Gustavo Braga")).ok).toBe(true);
    const blocked = await include("Patrícia Gomes");
    expect(blocked).toMatchObject({ ok: false, needsConfirm: true });
    expect(blocked.message).toContain("vencido");
    const patricia = (await emailOf("Patrícia Gomes")).id;
    expect((await inClass(YESTERDAY, time)).some((x) => x.studentId === patricia)).toBe(false);
  });
});
