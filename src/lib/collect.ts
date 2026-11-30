import {
  MESSAGE_LABEL, billingGroups, billingPhone, buildGroupMessage, buildReactivationMessage,
  type BillingGroup, type MessageType, type PayerMap, type Row,
} from "./rules";
import type { Settings, Student } from "./types";
import { phoneKey, whatsappUrl } from "./validators";

const link = (phone: string, text: string) => (phoneKey(phone) ? whatsappUrl(phone, text) : null);

/** Link do WhatsApp da cobrança agrupada (href null = sem WhatsApp). */
export function collectGroup(g: BillingGroup, st: Settings) {
  return { type: g.type, typeLabel: MESSAGE_LABEL[g.type], href: g.key ? link(g.whatsapp, buildGroupMessage(g, st)) : null };
}

export type Collect =
  | { kind: "send"; type: MessageType; typeLabel: string; label: "Cobrar" | "Reativar"; href: string | null }
  /** cobrado junto com outro aluno do mesmo pagador: o botão fica no primeiro do grupo */
  | { kind: "joined"; typeLabel: string; leader: Student };

/** Para telas por aluno: o que fazer com cada linha hoje (null = nada a cobrar). */
export function collector(rows: Row[], payers: PayerMap, st: Settings) {
  const groupOf = new Map<string, BillingGroup>();
  for (const g of billingGroups(rows, payers, st)) for (const m of g.members) groupOf.set(m.student.id, g);
  return (row: Row): Collect | null => {
    if (row.d.message === 5) {
      const href = link(billingPhone(row.student, payers), buildReactivationMessage(row, payers, st));
      return { kind: "send", type: 5, typeLabel: MESSAGE_LABEL[5], label: "Reativar", href };
    }
    const g = groupOf.get(row.student.id);
    if (!g) return null;
    const leader = g.members[0].student;
    if (leader.id !== row.student.id) return { kind: "joined", typeLabel: MESSAGE_LABEL[g.type], leader };
    return { kind: "send", label: "Cobrar", ...collectGroup(g, st) };
  };
}

/** @deprecated substituído por `collector` na fase 2 */
export function collectFor(row: Row, st: Settings) {
  const c = collector([row], new Map(), st)(row);
  return c?.kind === "send" && c.href ? { ...c, href: c.href } : null;
}
