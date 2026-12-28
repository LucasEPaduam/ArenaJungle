import { describe, expect, it } from "vitest";
import { BOOKING } from "../config/booking";
import { DEFAULT_SETTINGS } from "./defaults";
import {
  atomicCheck, canCancel, canMarkAbsent, classesOn, evaluateBooking, findClass, firstBlock, inBookingWindow, isDayOpen, nowManaus, seatsTaken,
  weekRange, weekUsage, weekdayIndex, type Clock, type Reservation, type ReservationStatus,
  parseCapacity,
  countingMonth, countingStarted, countingYear, monthlyTotals, ranking, rankingFilter, studentTrainings, trainingStart,
} from "./booking";
import { simulatedNow } from "./clock";

// 2026-12-07 é segunda-feira. Grade: seg 06:15 Cross, seg 09:15 Adapt+, ter 09:15 Kids, sáb 09:15 Jungle Aulão.
const MON = "2026-12-07";
const TUE = "2026-12-08";
const WED = "2026-12-09";
const clock = (date: string, hhmm: string): Clock => ({ date, minutes: Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) });
const ok = { situation: "ATIVO" as const, daysLeft: 10 };

let n = 0;
const res = (date: string, time: string, status: ReservationStatus = "reservado", studentId: string | null = "s1"): Reservation => ({
  id: `r${++n}`, studentId, guestName: studentId ? null : "Visitante", classDate: date, classTime: time,
  modality: findClass(date, time)?.modality ?? "Cross Training", status, origin: "aluno", createdAt: "", updatedAt: "",
});

const check = (over: { date?: string; time?: string; plan?: string; now?: Clock; own?: Reservation[]; seats?: number; capacity?: number; member?: typeof ok | { situation: "INATIVO"; daysLeft: number }; actor?: "aluno" | "admin" }) => {
  const date = over.date ?? MON;
  const time = over.time ?? "06:15";
  const cls = findClass(date, time)!;
  return evaluateBooking({
    now: over.now ?? clock(MON, "05:00"), cls, planId: over.plan ?? "MENSAL 3X", member: over.member ?? ok,
    own: over.own ?? [], seats: over.seats ?? 0, capacity: over.capacity ?? DEFAULT_SETTINGS.classCapacity, actor: over.actor ?? "aluno",
  });
};
const codes = (v: ReturnType<typeof check>) => v.map((x) => x.code);

describe("calendário e fuso de Manaus", () => {
  it("gera as aulas do dia pela grade (0 = sem aula, domingo não tem)", () => {
    expect(weekdayIndex(MON)).toBe(0);
    expect(classesOn(MON).map((c) => c.time)).toContain("06:15");
    expect(classesOn("2026-12-12").map((c) => c.modality)).toEqual(["Jungle Aulão"]); // sábado
    expect(classesOn("2026-12-13")).toEqual([]); // domingo
    expect(findClass(MON, "09:15")?.modality).toBe("Adapt+");
    expect(findClass(TUE, "09:15")?.modality).toBe("Cross Kids");
    expect(findClass(MON, "03:00")).toBeNull();
  });
  it("virada de dia: 00:00 em Manaus é 04:00 UTC", () => {
    expect(nowManaus(new Date("2026-12-07T03:59:00Z"))).toEqual({ date: "2026-12-06", minutes: 23 * 60 + 59 });
    expect(nowManaus(new Date("2026-12-07T04:00:00Z"))).toEqual({ date: "2026-12-07", minutes: 0 });
    expect(nowManaus(new Date("2026-12-08T02:30:00Z"))).toEqual({ date: "2026-12-07", minutes: 22 * 60 + 30 });
  });
  it("a semana vai de segunda a domingo", () => {
    expect(weekRange(MON)).toEqual({ start: MON, end: "2026-12-13" });
    expect(weekRange("2026-12-13")).toEqual({ start: MON, end: "2026-12-13" });
    expect(weekRange("2026-12-14").start).toBe("2026-12-14");
  });
});

const SUN = "2026-12-13";
const SAT = "2026-12-12";
const NEXT_MON = "2026-12-14";
const aulao = { date: SAT, time: "09:15", now: clock(SAT, "05:00") };

describe("abertura do check-in", () => {
  it("hoje e amanhã valem; depois de amanhã não", () => {
    const now = clock(MON, "22:00");
    expect(inBookingWindow(now, MON)).toBe(true);
    expect(inBookingWindow(now, TUE)).toBe(true);
    expect(inBookingWindow(now, WED)).toBe(false);
    expect(inBookingWindow(now, "2026-12-06")).toBe(false);
    expect(codes(check({ now, date: WED }))).toContain("janela");
  });
  it("amanhã: fechado às 20:59, aberto às 21:00", () => {
    expect(isDayOpen(clock(MON, "20:59"), TUE)).toBe(false);
    expect(codes(check({ now: clock(MON, "20:59"), date: TUE }))).toEqual(["nao_abriu"]);
    expect(firstBlock(check({ now: clock(MON, "20:59"), date: TUE }))).toBe("O check-in de amanhã abre às 21:00.");
    expect(isDayOpen(clock(MON, "21:00"), TUE)).toBe(true);
    expect(codes(check({ now: clock(MON, "21:00"), date: TUE }))).toEqual([]);
  });
  it("hoje está sempre aberto, antes e depois das 21:00", () => {
    expect(isDayOpen(clock(MON, "00:00"), MON)).toBe(true);
    expect(isDayOpen(clock(MON, "23:00"), MON)).toBe(true);
    expect(codes(check({ now: clock(MON, "00:00") }))).toEqual([]);
  });
  it("virada de dia em Manaus: às 00:00, o novo 'amanhã' só abre às 21:00", () => {
    const before = nowManaus(new Date("2026-12-08T03:59:00Z")); // 23:59 de segunda
    expect(codes(check({ now: before, date: TUE }))).toEqual([]);
    const after = nowManaus(new Date("2026-12-08T04:00:00Z")); // 00:00 de terça
    expect(codes(check({ now: after, date: WED }))).toEqual(["nao_abriu"]);
  });
  it("virada de semana: no domingo às 21:00 abre a segunda, que conta na semana nova", () => {
    const lastWeek = [res(MON, "06:15"), res(TUE, "06:15"), res(WED, "06:15")]; // limite 3X da semana anterior cheio
    expect(codes(check({ now: clock(SUN, "20:59"), date: NEXT_MON, own: lastWeek }))).toEqual(["nao_abriu"]);
    expect(codes(check({ now: clock(SUN, "21:00"), date: NEXT_MON, own: lastWeek }))).toEqual([]);
    expect(weekUsage([...lastWeek, res(NEXT_MON, "06:15")], "MENSAL 3X", NEXT_MON).used).toBe(1);
  });
  it("o admin não tem abertura nem fechamento", () => {
    expect(codes(check({ actor: "admin", date: WED }))).toEqual([]);
    expect(codes(check({ actor: "admin", now: clock(MON, "10:00") }))).toEqual([]);
  });
});

describe("fechamento e cancelamento (5 minutos antes)", () => {
  it("06:09 ainda marca e cancela; a partir de 06:10 não", () => {
    expect(codes(check({ now: clock(MON, "06:09") }))).toEqual([]);
    expect(canCancel(clock(MON, "06:09"), MON, "06:15")).toBe(true);
    for (const hhmm of ["06:10", "06:15", "08:00"]) {
      expect(codes(check({ now: clock(MON, hhmm) }))).toContain("encerrada");
      expect(canCancel(clock(MON, hhmm), MON, "06:15")).toBe(false);
    }
    expect(canCancel(clock(TUE, "00:00"), MON, "06:15")).toBe(false);
  });
  it("cancelado não conta: dá para trocar de horário no mesmo dia ou repetir o mesmo", () => {
    const own = [res(MON, "06:15", "cancelado")];
    expect(codes(check({ own }))).toEqual([]);
    expect(codes(check({ own, time: "07:15" }))).toEqual([]);
    expect(weekUsage(own, "MENSAL 3X", MON).used).toBe(0);
  });
  it("removido pelo admin não conta e libera outro horário do dia", () => {
    expect(codes(check({ time: "07:15", own: [res(MON, "06:15", "removido")] }))).toEqual([]);
  });
});

describe("modalidade por plano", () => {
  const tueKids = { date: TUE, time: "09:15", now: clock(TUE, "05:00") };
  it("mensal e semestral: Cross Training e Jungle Aulão; não Adapt+ nem Kids", () => {
    for (const plan of ["MENSAL 3X", "MENSAL 5X", "SEMESTRAL 3X", "SEMESTRAL 5X"]) {
      expect(codes(check({ plan }))).toEqual([]);
      expect(codes(check({ plan, ...aulao }))).toEqual([]);
      expect(codes(check({ plan, time: "09:15" }))).toContain("modalidade"); // Adapt+
      expect(codes(check({ plan, ...tueKids }))).toContain("modalidade"); // Kids
    }
  });
  it("Kids: somente Cross Kids e Jungle Aulão", () => {
    expect(codes(check({ plan: "KIDS", ...tueKids }))).toEqual([]);
    expect(codes(check({ plan: "KIDS", ...aulao }))).toEqual([]);
    expect(codes(check({ plan: "KIDS" }))).toContain("modalidade"); // Cross Training
    expect(codes(check({ plan: "KIDS", time: "09:15" }))).toContain("modalidade"); // Adapt+
  });
  it("Adapt+: somente Adapt+ e Jungle Aulão", () => {
    expect(codes(check({ plan: "ADAPT+", time: "09:15" }))).toEqual([]);
    expect(codes(check({ plan: "ADAPT+", ...aulao }))).toEqual([]);
    expect(codes(check({ plan: "ADAPT+" }))).toContain("modalidade"); // Cross Training
    expect(codes(check({ plan: "ADAPT+", ...tueKids }))).toContain("modalidade"); // Kids
  });
  it("plano desconhecido não faz check-in", () => expect(codes(check({ plan: "OUTRO" }))).toContain("modalidade"));
});

describe("plano em dia (tolerância de 5 dias)", () => {
  const late = (days: number, situation: "ATIVO" | "INATIVO" = "ATIVO") => codes(check({ member: { situation, daysLeft: -days } as typeof ok }));
  it("até 5 dias de atraso faz check-in; no 6º é bloqueado", () => {
    expect(BOOKING.overdueGraceDays).toBe(5);
    expect(late(0)).toEqual([]);
    expect(late(1)).toEqual([]);
    expect(late(5)).toEqual([]);
    expect(late(6)).toEqual(["plano_vencido"]);
  });
  it("inativo é sempre bloqueado, mesmo dentro da tolerância; sem vencimento também", () => {
    expect(late(3, "INATIVO")).toEqual(["plano_vencido"]);
    expect(codes(check({ member: { situation: "ATIVO", daysLeft: null as unknown as number } }))).toContain("plano_vencido");
  });
  it("o aulão também exige plano em dia", () => {
    expect(codes(check({ ...aulao, member: { situation: "INATIVO", daysLeft: -9 } }))).toEqual(["plano_vencido"]);
  });
  it("o admin pode ignorar (aviso 'soft')", () => {
    const v = check({ actor: "admin", member: { situation: "INATIVO", daysLeft: -9 } });
    expect(v.every((x) => x.soft)).toBe(true);
  });
});

describe("limite diário e semanal", () => {
  const fri = { date: "2026-12-11", time: "07:15", now: clock("2026-12-11", "05:00") };
  const week = (count: number) => [MON, TUE, WED, "2026-12-10"].slice(0, count).map((d) => res(d, "06:15"));
  it("1 check-in por dia", () => {
    expect(codes(check({ time: "07:15", own: [res(MON, "06:15")] }))).toContain("limite_diario");
    expect(codes(check({ now: clock(MON, "22:00"), date: TUE, time: "07:15", own: [res(MON, "06:15")] }))).toEqual([]);
  });
  it("semanal: 3X = 3, 5X = 5, Kids = 2, Adapt+ = 2", () => {
    expect(codes(check({ ...fri, own: week(3) }))).toContain("limite_semanal");
    expect(codes(check({ ...fri, plan: "SEMESTRAL 3X", own: week(3) }))).toContain("limite_semanal");
    expect(codes(check({ ...fri, plan: "MENSAL 5X", own: week(4) }))).toEqual([]);
    expect(codes(check({ ...fri, plan: "MENSAL 5X", own: [...week(4), res(SUN, "06:15")] }))).toContain("limite_semanal");
    const thu = { date: "2026-12-10", time: "15:00", now: clock("2026-12-10", "05:00") };
    expect(codes(check({ ...thu, plan: "KIDS", own: [res(TUE, "09:15")] }))).toEqual([]);
    expect(codes(check({ ...thu, plan: "KIDS", own: [res(TUE, "09:15"), res(TUE, "15:00")] }))).toContain("limite_semanal");
    expect(codes(check({ time: "09:15", plan: "ADAPT+", own: [res(TUE, "06:15"), res(WED, "09:15")] }))).toContain("limite_semanal");
  });
  it("Jungle Aulão pode ser marcado com o limite semanal atingido, inclusive no Kids", () => {
    expect(codes(check({ ...aulao, own: week(3) }))).toEqual([]);
    expect(codes(check({ ...aulao, plan: "KIDS", own: [res(TUE, "09:15"), res("2026-12-10", "09:15")] }))).toEqual([]);
  });
  it("Jungle Aulão não entra no contador nem gasta a semana, mas vale como o check-in do dia", () => {
    const own = [res(SAT, "09:15"), res(MON, "06:15"), res(TUE, "06:15")];
    expect(weekUsage(own, "MENSAL 3X", MON).used).toBe(2);
    expect(codes(check({ date: WED, time: "07:15", now: clock(WED, "05:00"), own }))).toEqual([]);
    expect(codes(check({ ...aulao, own: [res(SAT, "07:15")] }))).toContain("limite_diario");
  });
  it("a semana é segunda a domingo: aulas da semana passada não contam", () => {
    expect(codes(check({ own: [res("2026-12-02", "06:15"), res("2026-12-03", "06:15"), res("2026-12-04", "06:15")] }))).toEqual([]);
  });
  it("só check-in e falta contam; falta abonada, cancelado e removido não", () => {
    const used = (s: ReservationStatus) => weekUsage([res(MON, "06:15", s)], "MENSAL 3X", MON).used;
    expect(used("reservado")).toBe(1);
    expect(used("faltou")).toBe(1);
    expect(used("falta_abonada")).toBe(0);
    expect(used("cancelado")).toBe(0);
    expect(used("removido")).toBe(0);
  });
  it("admin pode ignorar os limites (aviso 'soft')", () => {
    const v = check({ actor: "admin", time: "07:15", own: [res(MON, "06:15")] });
    expect(codes(v)).toContain("limite_diario");
    expect(v.every((x) => x.soft)).toBe(true);
  });
});

describe("falta", () => {
  it("'faltou' só a partir do início da aula", () => {
    expect(canMarkAbsent(clock(MON, "06:14"), MON, "06:15")).toBe(false);
    expect(canMarkAbsent(clock(MON, "06:15"), MON, "06:15")).toBe(true);
    expect(canMarkAbsent(clock(TUE, "00:00"), MON, "06:15")).toBe(true);
  });
  it("falta conta no limite semanal; abonada deixa de contar", () => {
    const fri = { date: "2026-12-11", time: "07:15", now: clock("2026-12-11", "05:00") };
    const two = [res(MON, "06:15"), res(TUE, "06:15")];
    expect(codes(check({ ...fri, own: [...two, res(WED, "06:15", "faltou")] }))).toContain("limite_semanal");
    expect(codes(check({ ...fri, own: [...two, res(WED, "06:15", "falta_abonada")] }))).toEqual([]);
  });
  it("falta no aulão não conta na semana", () => expect(weekUsage([res(SAT, "09:15", "faltou")], "MENSAL 3X", MON).used).toBe(0));
});

describe("turma cheia e duplicidade", () => {
  it("12 vagas: a 13ª é recusada, inclusive para o admin e no aulão, sem como ignorar", () => {
    expect(DEFAULT_SETTINGS.classCapacity).toBe(12);
    expect(codes(check({ seats: 11 }))).toEqual([]);
    expect(codes(check({ ...aulao, seats: 12 }))).toEqual(["cheia"]);
    for (const actor of ["aluno", "admin"] as const) {
      const v = check({ seats: 12, actor });
      expect(codes(v)).toContain("cheia");
      expect(v.find((x) => x.code === "cheia")!.soft).toBe(false);
    }
  });
  it("limite 10: a 11ª é recusada; aula já acima do limite continua recusando", () => {
    expect(codes(check({ seats: 9, capacity: 10 }))).toEqual([]);
    for (const seats of [10, 11]) {
      expect(codes(check({ seats, capacity: 10, actor: "admin" }))).toContain("cheia");
      expect(codes(check({ seats, capacity: 10 }))).toContain("cheia");
    }
  });
  it("vagas configuradas: inteiro de 1 a 30", () => {
    expect(["1", "10", "30"].map(parseCapacity)).toEqual([1, 10, 30]);
    for (const bad of ["0", "31", "", "10.5", "10,5", "-1", "1e1", "dez"]) expect(parseCapacity(bad)).toBeNull();
  });
  it("conta vagas por aula; faltou e abonada ocupam, cancelado e removido não", () => {
    const list = [res(MON, "06:15"), res(MON, "06:15", "faltou", null), res(MON, "06:15", "falta_abonada"), res(MON, "06:15", "cancelado"), res(MON, "06:15", "removido"), res(MON, "07:15")];
    expect(seatsTaken(list, MON, "06:15")).toBe(3);
  });
  it("não permite dois check-ins ativos na mesma aula, nem para o admin", () => {
    for (const actor of ["aluno", "admin"] as const) {
      const v = check({ actor, own: [res(MON, "06:15")] });
      expect(codes(v)).toContain("duplicada");
      expect(v.find((x) => x.code === "duplicada")!.soft).toBe(false);
    }
  });
});

describe("verificação atômica (memória e SQL fazem a mesma conta)", () => {
  const base = { seats: 0, capacity: 12, duplicate: false, usedDay: 0, usedWeek: 0, dailyLimit: 1, weeklyLimit: 3, weeklyExempt: false };
  it("devolve o primeiro motivo, na ordem: cheia, duplicada, diário, semanal", () => {
    expect(atomicCheck(base)).toBeNull();
    expect(atomicCheck({ ...base, seats: 12 })).toBe("cheia");
    expect(atomicCheck({ ...base, seats: 12, duplicate: true })).toBe("cheia");
    expect(atomicCheck({ ...base, duplicate: true })).toBe("duplicada");
    expect(atomicCheck({ ...base, usedDay: 1 })).toBe("limite_diario");
    expect(atomicCheck({ ...base, usedWeek: 3 })).toBe("limite_semanal");
  });
  it("aula fora do limite semanal ignora só o semanal", () => {
    expect(atomicCheck({ ...base, usedWeek: 9, weeklyExempt: true })).toBeNull();
    expect(atomicCheck({ ...base, usedDay: 1, weeklyExempt: true })).toBe("limite_diario");
  });
  it("sem limites (admin confirmou), só capacidade e duplicidade valem", () => {
    const free = { ...base, dailyLimit: null, weeklyLimit: null, usedDay: 5, usedWeek: 9 };
    expect(atomicCheck(free)).toBeNull();
    expect(atomicCheck({ ...free, seats: 12 })).toBe("cheia");
    expect(atomicCheck({ ...free, duplicate: true })).toBe("duplicada");
  });
});

describe("hora simulada (só modo demo fora de produção)", () => {
  const env = { NODE_ENV: "development", DEMO_NOW: "2026-12-03T20:59" };
  it("vale no modo demo, no horário de Manaus", () => expect(nowManaus(simulatedNow(env)!)).toEqual({ date: "2026-12-03", minutes: 20 * 60 + 59 }));
  it("é ignorada em produção, na Netlify, com Supabase ou com valor inválido", () => {
    expect(simulatedNow({ ...env, NODE_ENV: "production" })).toBeNull();
    expect(simulatedNow({ ...env, NETLIFY: "true" })).toBeNull();
    expect(simulatedNow({ ...env, NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(simulatedNow({ ...env, DEMO_NOW: "2026-02-30T10:00" })).toBeNull();
    expect(simulatedNow({ ...env, DEMO_NOW: "amanhã" })).toBeNull();
    expect(simulatedNow({ NODE_ENV: "development" })).toBeNull();
  });
});

describe("treinos do mês e ranking", () => {
  const LIVE = trainingStart("supabase");
  const DEMO = trainingStart("demo");
  const done = (date: string, studentId: string | null, time = "06:15"): Reservation => ({ ...res(date, time, "reservado", studentId), attendedAt: `${date}T12:00:00Z` });
  const people = [
    { id: "a", name: "Ana", planId: "MENSAL 3X" },
    { id: "b", name: "Bia", planId: "SEMESTRAL 3X" },
    { id: "c", name: "Caio", planId: "MENSAL 5X" },
    { id: "k", name: "Kim", planId: "KIDS" },
    { id: "z", name: "Zeca", planId: "ADAPT+" },
  ];

  it("começa em 2027 no Supabase e em 2026 na demonstração", () => {
    expect([LIVE, DEMO]).toEqual(["2027-01-01", "2026-01-01"]);
    expect(countingStarted("2026-12-31", LIVE)).toBe(false);
    expect(countingStarted("2027-01-01", LIVE)).toBe(true);
    expect(countingStarted("2025-12-31", DEMO)).toBe(false);
    expect(countingStarted("2026-01-01", DEMO)).toBe(true);
  });

  it("mês pedido só vale entre o início e o mês atual", () => {
    expect(countingMonth("2027-01", "2027-03-10", LIVE)).toBe("2027-01");
    for (const bad of [undefined, "2026-12", "2027-04", "2027-13", "abc"]) expect(countingMonth(bad, "2027-03-10", LIVE)).toBe("2027-03");
    expect(countingMonth("2026-12", "2027-01-05", DEMO)).toBe("2026-12");
    expect(countingMonth("2025-12", "2027-01-05", DEMO)).toBe("2027-01");
  });

  it("treino é presença confirmada, no mês da aula, da mais recente para a mais antiga; Jungle Aulão conta", () => {
    const list = [
      done("2027-01-04", "a"),
      done("2027-01-09", "a", "09:15"), // sábado: aulão
      done("2027-01-04", "a", "09:15"),
      res("2027-01-05", "06:15", "reservado", "a"), // sem confirmar
      { ...done("2027-01-06", "a"), status: "cancelado" as const },
      done("2027-02-01", "a"),
      done("2027-01-07", "b"),
      done("2027-01-07", null), // visitante
    ];
    expect(studentTrainings(list, "a", "2027-01", LIVE).map((r) => `${r.classDate} ${r.classTime}`)).toEqual(["2027-01-09 09:15", "2027-01-04 09:15", "2027-01-04 06:15"]);
  });

  it("nada antes da data de início conta", () => {
    const list = [done("2026-12-14", "a")];
    expect(studentTrainings(list, "a", "2026-12", LIVE)).toEqual([]);
    expect(studentTrainings(list, "a", "2026-12", DEMO)).toHaveLength(1);
    expect(ranking(people, list, "2026-12", LIVE, "geral")).toEqual([]);
    expect(ranking(people, list, "2026-12", DEMO, "geral")).toHaveLength(1);
  });

  it("empate divide a posição, em ordem de nome, e quem não treinou fica fora", () => {
    const list = [
      done("2027-01-04", "c"), done("2027-01-05", "c"),
      done("2027-01-04", "b"), done("2027-01-05", "b"),
      done("2027-01-04", "a"),
      done("2027-01-04", "k"),
      done("2027-01-04", null), done("2027-01-05", "apagado"),
    ];
    expect(ranking(people, list, "2027-01", LIVE, "geral").map((r) => [r.position, r.name, r.total]))
      .toEqual([[1, "Bia", 2], [1, "Caio", 2], [3, "Ana", 1], [3, "Kim", 1]]);
  });

  it("filtra pelo plano atual, com Mensal e Semestral juntos", () => {
    const list = people.map((p) => done("2027-01-04", p.id));
    const names = (f: string) => ranking(people, list, "2027-01", LIVE, rankingFilter(f)).map((r) => r.name);
    expect(names("3x")).toEqual(["Ana", "Bia"]);
    expect(names("5x")).toEqual(["Caio"]);
    expect(names("kids")).toEqual(["Kim"]);
    expect(names("adapt")).toEqual(["Zeca"]);
    expect(names("qualquer")).toHaveLength(5);
  });

  it("ano pedido só vale entre o ano de início e o atual", () => {
    expect(countingYear("2027", "2028-03-10", LIVE)).toBe("2027");
    for (const bad of [undefined, "", "2026", "2029", "27", "abc", "2027-01"]) expect(countingYear(bad, "2028-03-10", LIVE)).toBe("2028");
    expect(countingYear("2026", "2027-01-05", DEMO)).toBe("2026");
  });

  it("ranking do ano soma os meses, com empate, e não mistura anos nem o que veio antes do início", () => {
    const list = [
      done("2027-01-04", "a"), done("2027-03-01", "a"),
      done("2027-02-01", "b"), done("2027-12-31", "b"),
      done("2027-05-03", "c"),
      done("2026-12-14", "c"), done("2028-01-03", "c"),
    ];
    expect(ranking(people, list, "2027", LIVE, "geral").map((r) => [r.position, r.name, r.total])).toEqual([[1, "Ana", 2], [1, "Bia", 2], [3, "Caio", 1]]);
    expect(ranking(people, list, "2026", LIVE, "geral")).toEqual([]);
    expect(ranking(people, list, "2026", DEMO, "geral").map((r) => r.name)).toEqual(["Caio"]);
  });

  it("total por mês no ano: só meses com treino, do mais recente para o mais antigo", () => {
    const list = [
      done("2027-01-04", "a"), done("2027-03-01", "a"), done("2027-03-02", "a"), done("2027-11-08", "a"),
      res("2027-02-01", "06:15", "reservado", "a"), done("2027-04-05", "b"), done("2026-12-14", "a"),
    ];
    expect(monthlyTotals(list, "a", "2027", LIVE)).toEqual([{ month: "2027-11", total: 1 }, { month: "2027-03", total: 2 }, { month: "2027-01", total: 1 }]);
    expect(monthlyTotals(list, "a", "2026", LIVE)).toEqual([]);
  });
});
