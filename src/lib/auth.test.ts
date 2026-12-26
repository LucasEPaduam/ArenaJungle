import { describe, expect, it, vi } from "vitest";
import {
  alreadyExists, destinationFor, identify, isEmail, LOGIN_ERROR, loginErrorMessage, NO_ACCESS_MESSAGE, normalizeEmail,
  PASSWORD_REQUEST_NOTICE, passwordProblem, passwordRedirectTo, processPasswordRequest, RATE_LIMIT_ERROR, saveErrorKey,
} from "./auth";
import { createRecoveryMark, RECOVERY_SECONDS, validRecoveryMark } from "./recoveryMark";
import type { Payer, Student } from "./types";

const st = (id: string, over: Partial<Student>) => ({ id, name: id, email: "", payerId: null, entryDate: "2026-01-10", registeredAt: null, ...over }) as Student;
const students = [
  st("aluno", { email: "aluno@x.com" }),
  st("pre", { email: "pre@x.com", entryDate: null }),
  st("filho", { payerId: "p1" }),
  st("filho-pre", { payerId: "p2", entryDate: null }),
];
const payers = [{ id: "p1", name: "Mãe", email: "mae@x.com" }, { id: "p2", name: "Pai", email: "pai@x.com" }] as Payer[];
const repo = {
  findStudentByEmail: async (e: string) => students.find((s) => s.email === e) ?? null,
  findPayersByEmail: async (e: string) => payers.filter((p) => p.email === e),
  listStudents: async () => students,
  findCoachByEmail: async () => null,
};
const admins = ["dono@x.com"];

const request = async (email: string) => {
  const deps = {
    hasAccess: async (e: string) => (await identify(e, admins, repo)) !== null,
    ensureUser: vi.fn(async () => {}),
    sendRecovery: vi.fn(async () => {}),
  };
  await processPasswordRequest(email, deps);
  return deps;
};

describe("quem pode pedir senha (mesma regra de quem pode entrar)", () => {
  it.each(["dono@x.com", "aluno@x.com", "mae@x.com"])("%s: garante o usuário e envia o e-mail", async (email) => {
    const deps = await request(email);
    expect(deps.ensureUser).toHaveBeenCalledWith(email);
    expect(deps.sendRecovery).toHaveBeenCalledWith(email);
  });

  it.each(["pre@x.com", "pai@x.com", "estranho@x.com", ""])("'%s': não cria usuário nem envia nada", async (email) => {
    const deps = await request(email);
    expect(deps.ensureUser).not.toHaveBeenCalled();
    expect(deps.sendRecovery).not.toHaveBeenCalled();
  });

  it("a mensagem da tela é fixa e não afirma que o cadastro existe", () => {
    expect(PASSWORD_REQUEST_NOTICE).toBe("Se este e-mail estiver cadastrado, você receberá uma mensagem para criar sua senha. Verifique também o spam.");
  });

  it("usuário que já existe no Auth (inclusive do link antigo) não é erro", () => {
    expect(alreadyExists({ code: "email_exists" })).toBe(true);
    expect(alreadyExists({ message: "A user with this email address has already been registered" })).toBe(true);
    expect(alreadyExists({ code: "unexpected_failure", message: "boom" })).toBe(false);
  });

  it("o link do e-mail volta para /auth/definir-senha no endereço configurado", () => {
    expect(passwordRedirectTo("https://www.arenajunglecross.com.br/")).toBe("https://www.arenajunglecross.com.br/auth/definir-senha");
    expect(passwordRedirectTo(undefined)).toBe("http://localhost:3000/auth/definir-senha");
  });

  it("normaliza e confere o e-mail", () => {
    expect(normalizeEmail("  Aluno@X.com ")).toBe("aluno@x.com");
    expect(isEmail("aluno@x.com")).toBe(true);
    expect(isEmail("aluno")).toBe(false);
  });
});

describe("erros do login", () => {
  it("é sempre genérico, menos no excesso de tentativas", () => {
    for (const code of ["invalid_credentials", "email_not_confirmed", "user_banned", undefined])
      expect(loginErrorMessage({ status: 400, code })).toBe(LOGIN_ERROR);
    expect(loginErrorMessage({ status: 429 })).toBe(RATE_LIMIT_ERROR);
    expect(loginErrorMessage({ code: "over_request_rate_limit" })).toBe(RATE_LIMIT_ERROR);
  });
});

describe("destino após entrar", () => {
  it("admin vai ao painel, aluno e responsável à área do aluno", async () => {
    expect(destinationFor(await identify("dono@x.com", admins, repo))).toBe("/admin");
    expect(destinationFor(await identify("aluno@x.com", admins, repo))).toBe("/aluno");
    expect(destinationFor(await identify("mae@x.com", admins, repo))).toBe("/aluno");
  });

  it("visitante sem login volta ao /entrar sem mensagem", () => {
    expect(destinationFor(null, false)).toBe("/entrar");
  });

  it("sem matrícula volta ao login com o aviso", async () => {
    expect(destinationFor(await identify("pre@x.com", admins, repo))).toBe("/entrar?erro=" + encodeURIComponent(NO_ACCESS_MESSAGE));
  });
});

describe("senha nova", () => {
  it("mínimo de 8 caracteres", () => {
    expect(passwordProblem("1234567", "1234567")).toMatch(/8 caracteres/);
    expect(passwordProblem("12345678", "12345678")).toBeNull();
  });

  it("confirmação precisa ser igual e há um teto de 72 bytes", () => {
    expect(passwordProblem("12345678", "12345679")).toMatch(/iguais/);
    expect(passwordProblem("a".repeat(72), "a".repeat(72))).toBeNull();
    expect(passwordProblem("á".repeat(37), "á".repeat(37))).toMatch(/longa/);
  });

  it("classifica a recusa do servidor", () => {
    expect(saveErrorKey({ code: "weak_password" })).toBe("fraca");
    expect(saveErrorKey({ code: "same_password" })).toBe("igual");
    expect(saveErrorKey({ status: 500 })).toBe("falha");
  });
});

describe("marca de recuperação", () => {
  const now = 1_000_000;
  const mark = createRecoveryMark("u1", "segredo", now);

  it("vale para o mesmo usuário, dentro do prazo", () => {
    expect(validRecoveryMark(mark, "u1", "segredo", now + 1000)).toBe(true);
  });

  it("não vale para outro usuário, outro segredo, vencida, alterada ou ausente", () => {
    expect(validRecoveryMark(mark, "u2", "segredo", now)).toBe(false);
    expect(validRecoveryMark(mark, "u1", "outro", now)).toBe(false);
    expect(validRecoveryMark(mark, "u1", "segredo", now + RECOVERY_SECONDS * 1000)).toBe(false);
    const [, signature] = mark.split(".");
    expect(validRecoveryMark(`${now * 10}.${signature}`, "u1", "segredo", now)).toBe(false);
    expect(validRecoveryMark(undefined, "u1", "segredo", now)).toBe(false);
    expect(validRecoveryMark("", "u1", "segredo", now)).toBe(false);
  });
});
