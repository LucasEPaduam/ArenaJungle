import type { StatusKind } from "@/lib/rules";

export const KIND_BADGE: Record<StatusKind, string> = { ok: "b-ok", soon: "b-soon", today: "b-today", overdue: "b-overdue", inactive: "b-inactive", pre: "b-pre", check: "b-check" };
export const KIND_ROW: Record<StatusKind, string> = { ok: "", soon: "row-soon", today: "row-today", overdue: "row-overdue", inactive: "row-inactive", pre: "row-pre", check: "row-overdue" };

export function StatusBadge({ kind, children }: { kind: StatusKind; children: React.ReactNode }) {
  return <span className={`badge ${KIND_BADGE[kind]}`}>{children}</span>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "bad" | "good" }) {
  return (
    <div className="card p-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className={`h-display mt-1 text-4xl ${tone === "bad" ? "text-[var(--overdue)]" : tone === "good" ? "text-[var(--ok)]" : ""}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function PageTitle({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h1 className="h-display text-4xl sm:text-5xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Mensagens de retorno das ações (?ok=... / ?erro=...). */
export function Flash({ ok, erro }: { ok?: string; erro?: string }) {
  if (!ok && !erro) return null;
  return (
    <p role={erro ? "alert" : "status"}
      className={`mb-5 rounded-md px-4 py-2.5 text-sm font-semibold ${erro ? "b-overdue" : "b-ok"}`}>
      {erro ?? ok}
    </p>
  );
}

export const flash = (path: string, kind: "ok" | "erro", msg: string) => `${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`;
