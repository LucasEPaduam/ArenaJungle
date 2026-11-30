import { describe, expect, it } from "vitest";
import { memoryRepo } from "./memory";

describe("exclusão LGPD", () => {
  it("remove os registros do cadastro online do aluno e mantém os dos outros", async () => {
    const [a, b] = await memoryRepo.listStudents();
    for (const s of [a, b]) await memoryRepo.logRegistration({ status: "OK", studentId: s.id, name: s.name, whatsapp: s.whatsapp, note: "" });
    await memoryRepo.deleteStudent(a.id);
    const logs = await memoryRepo.listRegistrations();
    expect(logs.some((l) => l.studentId === a.id || (l.name === a.name && l.status === "OK"))).toBe(false);
    expect(logs.some((l) => l.studentId === b.id)).toBe(true);
  });
});
