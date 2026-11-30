import { describe, expect, it } from "vitest";
import { resolveStudentId, studentAccess } from "./access";
import type { Payer, Student } from "./types";

const st = (id: string, over: Partial<Student> = {}): Student => ({
  id, name: id, whatsapp: "", email: "", entryDate: "2026-11-01", lastPaymentDate: null, paymentMethod: null, planId: "KIDS",
  channel: "OUTRO", notes: "", registeredAt: null, payerId: null, loyaltyAckAt: null, goal: "", experience: "", health: "",
  emergencyName: "", emergencyPhone: "", imageConsent: null, ...over,
});
const PHONE = "+55 (92) 98111-0001";
const payer: Payer = { id: "p1", name: "Paula", whatsapp: PHONE, email: "paula@x.com", createdAt: "" };

describe("acesso da área do responsável", () => {
  const students = [st("filho", { payerId: "p1" }), st("novo", { payerId: "p1", entryDate: null }), st("outro", { whatsapp: PHONE, email: "outro@x.com" })];

  it("pagador vê só os dependentes matriculados", () => {
    expect(studentAccess("PAULA@x.com", null, [payer], students)).toEqual({ name: "Paula", studentId: "filho", familyIds: ["filho"], isPayer: true });
  });

  it("mesmo WhatsApp não dá acesso a ninguém", () => {
    expect(studentAccess("paula@x.com", null, [payer], students)!.familyIds).not.toContain("outro");
    // e quem paga por si não vê dependentes de um pagador com outro e-mail
    expect(studentAccess("outro@x.com", students[2], [payer], students)!.familyIds).toEqual(["outro"]);
  });

  it("pagador que treina vê a si mesmo primeiro", () => {
    const self = st("paula", { email: "paula@x.com" });
    expect(studentAccess("paula@x.com", self, [payer], [...students, self])!.familyIds).toEqual(["paula", "filho"]);
  });

  it("sem matrícula confirmada não há acesso; e-mail vazio não casa com ninguém", () => {
    expect(studentAccess("novo@x.com", st("n", { entryDate: null }), [], [])).toBeNull();
    expect(studentAccess("", null, [{ ...payer, email: "" }], students)).toBeNull();
  });

  it("resolveStudentId recusa id de fora da família", () => {
    const access = studentAccess("paula@x.com", null, [payer], students)!;
    expect(resolveStudentId(access, "filho")).toBe("filho");
    expect(resolveStudentId(access, "outro")).toBe("filho");
    expect(resolveStudentId(access)).toBe("filho");
  });
});
