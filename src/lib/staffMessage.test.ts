import { describe, expect, it } from "vitest";
import { staffMessage, type Violation } from "./booking";

const v = (code: Violation["code"], message: string): Violation => ({ code, message, soft: true });

describe("avisos para a equipe", () => {
  it("troca os textos escritos para o aluno", () => {
    expect(staffMessage(v("plano_vencido", "Plano vencido ou aguardando confirmação. Regularize na recepção para fazer check-in.")))
      .toBe("Aluno com plano vencido ou aguardando confirmação.");
    expect(staffMessage(v("limite_diario", "O check-in deste dia já foi usado."))).toBe("O aluno já usou o check-in deste dia.");
    expect(staffMessage(v("limite_semanal", "Limite da semana atingido (3 aulas)."))).toBe("O aluno atingiu o limite da semana (3 aulas).");
  });

  it("mantém os textos que já servem à equipe", () => {
    expect(staffMessage(v("modalidade", "O plano KIDS não inclui Cross Training."))).toBe("O plano KIDS não inclui Cross Training.");
  });
});
