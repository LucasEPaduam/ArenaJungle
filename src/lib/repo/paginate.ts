/** Linhas pedidas por vez (o Supabase limita cada resposta, por padrão a 1.000). */
export const PAGE_SIZE = 1000;

/**
 * Junta todas as páginas de uma consulta com ordenação estável. `page` recebe o intervalo (inclusive) do .range().
 * Avança pela quantidade recebida e só para na página vazia, mesmo que o limite do servidor seja menor que `size`.
 */
export async function fetchAll<T>(page: (from: number, to: number) => Promise<T[]>, size = PAGE_SIZE): Promise<T[]> {
  const all: T[] = [];
  for (;;) {
    const batch = await page(all.length, all.length + size - 1);
    if (!batch.length) return all;
    all.push(...batch);
  }
}
