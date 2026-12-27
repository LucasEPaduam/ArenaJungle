import { describe, expect, it } from "vitest";
import { fetchAll, PAGE_SIZE } from "./paginate";

/** Consulta falsa: respeita o .range() e, como o servidor, corta em `serverLimit` linhas por resposta. */
const table = (total: number, serverLimit = PAGE_SIZE) => {
  const data = Array.from({ length: total }, (_, i) => i);
  const starts: number[] = [];
  const page = async (from: number, to: number) => {
    starts.push(from);
    return data.slice(from, to + 1).slice(0, serverLimit);
  };
  return { data, starts, page };
};

describe("consulta sem corte", () => {
  it("traz tudo acima de 1.000 e só para na página vazia", async () => {
    const t = table(2500);
    expect(await fetchAll(t.page)).toEqual(t.data);
    expect(t.starts).toEqual([0, 1000, 2000, 2500]);
  });

  it("avança pela quantidade recebida quando o limite do servidor é menor", async () => {
    const t = table(25, 10);
    expect(await fetchAll(t.page)).toEqual(t.data);
    expect(t.starts).toEqual([0, 10, 20, 25]);
  });

  it("erro em uma página não devolve resultado pela metade", async () => {
    const page = async (from: number) => {
      if (from > 0) throw new Error("caiu");
      return [1];
    };
    await expect(fetchAll(page)).rejects.toThrow("caiu");
  });
});
