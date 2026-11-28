import { formatBR } from "./dates";
import { MESSAGE_LABEL, buildMessage, type Row } from "./rules";
import type { Settings } from "./types";
import { whatsappUrl } from "./validators";

/** Link do WhatsApp com a mensagem certa para o aluno hoje (ou null se não há cobrança). */
export function collectFor(row: Row, st: Settings) {
  const t = row.d.message;
  if (!t) return null;
  const text = buildMessage(t, row.student, row.d, st, formatBR);
  return { type: t, typeLabel: MESSAGE_LABEL[t], label: t === 5 ? "Reativar" : "Cobrar", href: whatsappUrl(row.student.whatsapp, text) };
}
