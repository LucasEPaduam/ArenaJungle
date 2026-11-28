import { diffDays } from "./dates";

/** Telefone BR: aceita 10 ou 11 dígitos (com ou sem +55) e grava +55 (DD) 9XXXX-XXXX. */
export function digitsOf(raw: string) {
  return (raw ?? "").replace(/\D/g, "");
}

export function nationalPhone(raw: string): string | null {
  let d = digitsOf(raw);
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  return d.length === 10 || d.length === 11 ? d : null;
}

export function normalizePhone(raw: string): { value: string; complete: boolean } {
  const d = nationalPhone(raw);
  if (!d) return { value: raw.trim(), complete: false };
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  const body = rest.length === 9 ? `${rest.slice(0, 5)}-${rest.slice(5)}` : `${rest.slice(0, 4)}-${rest.slice(4)}`;
  return { value: `+55 (${ddd}) ${body}`, complete: true };
}

/** Chave para detectar duplicidade de WhatsApp. */
export const phoneKey = (raw: string) => nationalPhone(raw) ?? digitsOf(raw);

export function whatsappUrl(phone: string, text = ""): string {
  const n = nationalPhone(phone);
  const full = n ? `55${n}` : digitsOf(phone);
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function isValidCPF(raw: string): boolean {
  const c = digitsOf(raw);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(c[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10]);
}

export function formatCPF(raw: string) {
  const c = digitsOf(raw);
  return c.length === 11 ? `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}` : raw.trim();
}

const SMALL = new Set(["da", "de", "do", "das", "dos", "e"]);
/** Capitaliza o nome quando veio todo em maiúsculas ou todo em minúsculas. */
export function cleanName(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ");
  if (!s) return s;
  if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
  return s
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

export const normalizeName = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s*\(\d+\)\s*$/, "").trim();

export const cleanEmail = (s: string) => s.trim().toLowerCase();

/** "@usuario" em minúsculas; aceita link do perfil. */
export function cleanSocial(raw: string): string {
  let s = raw.trim();
  if (!s) return "";
  s = s.replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\//i, "").replace(/[/?#].*$/, "");
  s = s.replace(/^@+/, "");
  return s ? `@${s.toLowerCase()}` : "";
}
export const socialUrl = (kind: "instagram" | "tiktok", handle: string) =>
  handle ? `https://${kind}.com/${kind === "tiktok" ? handle : handle.slice(1)}` : "";

export function ageOn(birthISO: string, today: string): number {
  const [by, bm, bd] = birthISO.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age--;
  return age;
}

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const daysBetween = diffDays;
