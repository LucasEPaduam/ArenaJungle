import { describe, expect, it } from "vitest";
import { awaitingAttendance, canConfirmPresence, isAttended, type BookRequest, type Clock, type Reservation } from "../booking";
import { memoryRepo as repo } from "./memory";

// 2027-06-07 é segunda-feira, bem depois das reservas de exemplo do modo demo
const DATE = "2027-06-07";
const req = (over: Partial<BookRequest>): BookRequest => ({
  studentId: null, guestName: "Visitante", classDate: DATE, classTime: "06:15", modality: "Cross Training", origin: "admin",
  capacity: 12, dailyLimit: null, weeklyLimit: null, weeklyExempt: ["Jungle Aulão"], ...over,
});
const book = async (over: Partial<BookRequest> = {}): Promise<Reservation> => {
  const r = await repo.createReservation(req(over));
  if (!r.ok) throw new Error("deveria fazer check-in");
  return r.reservation;
};
const get = async (id: string) => (await repo.getReservation(id))!;

describe("presença confirmada", () => {
  it("antes do início da aula não pode confirmar; a partir do início (e em dias anteriores) pode", () => {
    const at = (date: string, minutes: number): Clock => ({ date, minutes });
    expect(canConfirmPresence(at(DATE, 6 * 60 + 14), DATE, "06:15")).toBe(false);
    expect(canConfirmPresence(at(DATE, 6 * 60 + 15), DATE, "06:15")).toBe(true);
    expect(canConfirmPresence(at("2027-06-09", 8 * 60), DATE, "06:15")).toBe(true);
    expect(canConfirmPresence(at("2027-06-06", 23 * 60), DATE, "06:15")).toBe(false);
  });

  it("confirmar grava quem e quando; só vale uma vez", async () => {
    const x = await book();
    expect(isAttended(x)).toBe(false);
    expect(await repo.confirmAttendance(x.id, "admin@exemplo.com")).toBe(true);
    const after = await get(x.id);
    expect(isAttended(after)).toBe(true);
    expect(after.status).toBe("reservado");
    expect(after.attendedBy).toBe("admin@exemplo.com");
    expect(after.attendedAt).toBeTruthy();
    expect(await repo.confirmAttendance(x.id, "admin@exemplo.com")).toBe(false);
  });

  it("desfazer limpa a presença; sem presença confirmada não há o que desfazer", async () => {
    const x = await book();
    expect(await repo.undoAttendance(x.id)).toBe(false);
    await repo.confirmAttendance(x.id, "a@x.com");
    expect(await repo.undoAttendance(x.id)).toBe(true);
    const after = await get(x.id);
    expect(isAttended(after)).toBe(false);
    expect(after.attendedAt ?? null).toBeNull();
    expect(after.attendedBy ?? null).toBeNull();
    expect(after.status).toBe("reservado");
    expect(await repo.undoAttendance(x.id)).toBe(false);
  });

  it("confirmar todos: confirma só os 'reservado' pendentes e deixa de fora quem está com falta", async () => {
    const time = "07:15";
    const a = await book({ classTime: time, guestName: "A" });
    const b = await book({ classTime: time, guestName: "B" });
    const c = await book({ classTime: time, guestName: "C" });
    const d = await book({ classTime: time, guestName: "D" });
    await repo.confirmAttendance(a.id, "x"); // já confirmado
    await repo.changeReservationStatus(c.id, ["reservado"], "faltou");
    await repo.changeReservationStatus(d.id, ["reservado"], "cancelado");

    const list = (await repo.listReservations({ from: DATE, to: DATE })).filter((r) => r.classTime === time);
    const pending = awaitingAttendance(list);
    expect(pending.map((r) => r.id)).toEqual([b.id]);
    for (const r of pending) expect(await repo.confirmAttendance(r.id, "x")).toBe(true);

    expect(isAttended(await get(a.id))).toBe(true);
    expect(isAttended(await get(b.id))).toBe(true);
    expect(isAttended(await get(c.id))).toBe(false);
    expect((await get(c.id)).status).toBe("faltou");
    expect(awaitingAttendance((await repo.listReservations({ from: DATE, to: DATE })).filter((r) => r.classTime === time))).toEqual([]);
  });

  it("falta limpa a presença; e check-in com falta não pode ser confirmado", async () => {
    const x = await book({ classTime: "08:15" });
    await repo.confirmAttendance(x.id, "a@x.com");
    expect(await repo.changeReservationStatus(x.id, ["reservado"], "faltou")).toBe(true);
    const after = await get(x.id);
    expect(after.attendedAt ?? null).toBeNull();
    expect(after.attendedBy ?? null).toBeNull();
    expect(await repo.confirmAttendance(x.id, "a@x.com")).toBe(false);
    // desmarcar a falta volta a 'reservado' sem presença
    await repo.changeReservationStatus(x.id, ["faltou"], "reservado");
    expect(isAttended(await get(x.id))).toBe(false);
  });

  it("abono não confirma presença nem a mantém", async () => {
    const x = await book({ classTime: "09:15" });
    await repo.changeReservationStatus(x.id, ["reservado"], "faltou");
    await repo.changeReservationStatus(x.id, ["faltou"], "falta_abonada");
    expect(await repo.confirmAttendance(x.id, "a@x.com")).toBe(false);
    expect(isAttended(await get(x.id))).toBe(false);
    expect(awaitingAttendance([await get(x.id)])).toEqual([]);
  });

  it("remover e cancelar limpam a presença e impedem confirmar", async () => {
    const removed = await book({ classTime: "10:15" });
    const cancelled = await book({ classTime: "10:15", guestName: "Outro" });
    await repo.confirmAttendance(removed.id, "a@x.com");
    await repo.confirmAttendance(cancelled.id, "a@x.com");
    await repo.changeReservationStatus(removed.id, ["reservado", "faltou", "falta_abonada"], "removido");
    await repo.changeReservationStatus(cancelled.id, ["reservado"], "cancelado");
    for (const id of [removed.id, cancelled.id]) {
      const r = await get(id);
      expect(isAttended(r)).toBe(false);
      expect(r.attendedAt ?? null).toBeNull();
      expect(r.attendedBy ?? null).toBeNull();
      expect(await repo.confirmAttendance(id, "a@x.com")).toBe(false);
      expect(await repo.undoAttendance(id)).toBe(false);
    }
  });

  it("confirmar presença não muda vagas nem limites", async () => {
    const [s] = await repo.listStudents();
    const x = await book({ studentId: s.id, guestName: null, classDate: "2027-06-14", classTime: "06:15", dailyLimit: 1 });
    await repo.confirmAttendance(x.id, "a@x.com");
    const again = await repo.createReservation(req({ studentId: s.id, guestName: null, classDate: "2027-06-14", classTime: "07:15", dailyLimit: 1 }));
    expect(again).toEqual({ ok: false, code: "limite_diario" });
    const same = await repo.createReservation(req({ studentId: s.id, guestName: null, classDate: "2027-06-14", classTime: "06:15" }));
    expect(same).toEqual({ ok: false, code: "duplicada" });
  });
});
