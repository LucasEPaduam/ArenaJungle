/** Datas sempre como string ISO "yyyy-mm-dd" e aritmética em UTC (sem surpresas de fuso). */
export const TZ = "America/Manaus";

const pad = (n: number) => String(n).padStart(2, "0");
const toMs = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function todayISO(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const diffDays = (a: string, b: string) => Math.round((toMs(a) - toMs(b)) / 86_400_000);
export const addDays = (iso: string, n: number) => fromMs(toMs(iso) + n * 86_400_000);

/** Soma meses a partir da âncora, mantendo o dia (ajustado ao último dia do mês quando necessário). */
export function addMonths(anchor: string, n: number): string {
  const [y, m, d] = anchor.split("-").map(Number);
  const total = m - 1 + n;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${pad(nm + 1)}-${pad(Math.min(d, last))}`;
}

export function isValidISO(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return fromMs(toMs(iso)) === iso;
}

export const formatBR = (iso: string | null | undefined) =>
  iso && isValidISO(iso.slice(0, 10)) ? iso.slice(0, 10).split("-").reverse().join("/") : "—";

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const monthLabel = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`;
export const monthKey = (iso: string) => iso.slice(0, 7);

const MONTH_NAMES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "2027-01" -> "Janeiro de 2027" */
export function monthTitle(month: string): string {
  const name = MONTH_NAMES[Number(month.slice(5, 7)) - 1];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${month.slice(0, 4)}`;
}

/** Últimos n meses (inclui o atual), do mais antigo ao mais recente: [{key:"2026-11", label:"nov/26"}] */
export function lastMonths(today: string, n: number) {
  const out: { key: string; label: string }[] = [];
  const anchor = `${today.slice(0, 7)}-01`;
  for (let i = n - 1; i >= 0; i--) {
    const d = addMonths(anchor, -i);
    out.push({ key: monthKey(d), label: monthLabel(d) });
  }
  return out;
}

/**
 * Interpreta datas digitadas: só o dia (completa mês e ano atuais), ddmm, ddmmaa, ddmmaaaa,
 * com ou sem separadores. Ano válido de 2000 a 2100. Retorna ISO ou null.
 */
export function parseDateInput(raw: string, today: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const [ty, tm] = today.split("-").map(Number);
  let d: number, m: number, y: number;
  if (/[^\d]/.test(s)) {
    const parts = s.split(/\D+/).filter(Boolean);
    if (parts.length < 1 || parts.length > 3) return null;
    d = Number(parts[0]);
    m = parts[1] ? Number(parts[1]) : tm;
    if (parts[2]) {
      y = Number(parts[2]);
      if (parts[2].length <= 2) y += 2000;
      else if (parts[2].length !== 4) return null;
    } else y = ty;
  } else {
    if (s.length <= 2) {
      d = Number(s); m = tm; y = ty;
    } else if (s.length === 4) {
      d = Number(s.slice(0, 2)); m = Number(s.slice(2)); y = ty;
    } else if (s.length === 6) {
      d = Number(s.slice(0, 2)); m = Number(s.slice(2, 4)); y = 2000 + Number(s.slice(4));
    } else if (s.length === 8) {
      d = Number(s.slice(0, 2)); m = Number(s.slice(2, 4)); y = Number(s.slice(4));
    } else return null;
  }
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  return isValidISO(iso) ? iso : null;
}
