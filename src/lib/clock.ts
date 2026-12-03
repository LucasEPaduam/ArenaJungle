/**
 * "Agora" do app. Para teste manual, o MODO DEMO fora de produção aceita a variável opcional
 * DEMO_NOW="2026-12-03T20:59" (data e hora de Manaus, parada nesse instante).
 * Em produção, na Netlify ou com Supabase configurado ela é ignorada.
 */
import { isValidISO, TZ } from "./dates";

type Env = Record<string, string | undefined>;

export function simulatedNow(env: Env = process.env): Date | null {
  if (env.NODE_ENV === "production" || env.NETLIFY || env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)$/.exec(env.DEMO_NOW?.trim() ?? "");
  if (!m || !isValidISO(m[1])) return null;
  return new Date(`${m[1]}T${m[2]}:${m[3]}:00-04:00`); // Manaus é UTC-4, sem horário de verão
}

export const appNow = (): Date => simulatedNow() ?? new Date();

/** Aviso para as telas quando a hora é simulada; null no uso normal. */
export function simulatedLabel(): string | null {
  const at = simulatedNow();
  return at && `Modo demo · hora simulada: ${at.toLocaleString("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" })}`;
}
