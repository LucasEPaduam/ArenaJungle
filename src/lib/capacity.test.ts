import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { reserveClass } from "./bookingService";
import { occupiesSeat } from "./booking";
import { memoryRepo as repo } from "./repo/memory";

// segunda-feira distante, sem check-ins nem fechamentos nos dados do modo demo
const MON = "2027-06-07";
const include = (guestName: string) => reserveClass({ actor: "admin", actorLabel: "admin@demo", date: MON, time: "06:15", guestName, force: true });
const setCapacity = async (classCapacity: number) => repo.saveSettings({ ...(await repo.getSettings()), classCapacity });
const occupied = async () => (await repo.listReservations({ from: MON, to: MON })).filter(occupiesSeat).length;

describe("vagas por aula vindas das configurações", () => {
  beforeEach(() => {
    delete (globalThis as { __arenaDb?: unknown }).__arenaDb;
  });

  it("o serviço usa o valor salvo e, ao baixar o limite, ninguém é cancelado", async () => {
    expect((await repo.getSettings()).classCapacity).toBe(12);
    await setCapacity(10);
    for (let i = 1; i <= 10; i++) expect((await include(`Visitante ${i}`)).ok).toBe(true);
    expect(await include("Visitante 11")).toEqual({ ok: false, message: "Turma cheia." });

    await setCapacity(8);
    expect(await include("Visitante 11")).toEqual({ ok: false, message: "Turma cheia." });
    expect(await occupied()).toBe(10);

    await setCapacity(11);
    expect((await include("Visitante 11")).ok).toBe(true);
  });
});
