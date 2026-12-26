import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { PageTitle } from "@/components/ui";
import { formatBR } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Cadastro online" };
export const dynamic = "force-dynamic";

const BADGE = { OK: "b-ok", DUPLICADO: "b-soon", ERRO: "b-overdue" } as const;

export default async function Cadastros() {
  await requireAdmin();
  const logs = await repo().listRegistrations();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const link = `${site}/cadastro`;
  return (
    <>
      <PageTitle title="Cadastro online" sub="Link da ficha para os alunos e status de cada envio." />
      <section className="card flex flex-wrap items-center gap-3 p-5">
        <div className="min-w-0 flex-1"><p className="label">Link para divulgar</p><code className="block truncate text-sm">{link}</code></div>
        <CopyButton text={link} label="Copiar link" />
        <Link href="/cadastro" target="_blank" className="btn btn-ghost btn-sm">Abrir ficha</Link>
      </section>
      <div className="card mt-6 overflow-x-auto">
        <table className="tbl min-w-[720px]">
          <thead><tr><th>Quando</th><th>Nome</th><th>WhatsApp</th><th>Status</th><th>Observações</th></tr></thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap">{formatBR(l.createdAt)}</td>
                <td>{l.studentId ? <Link href={`/admin/alunos/${l.studentId}`} className="font-semibold hover:underline">{l.name}</Link> : l.name}</td>
                <td>{l.whatsapp}</td><td><span className={`badge ${BADGE[l.status]}`}>{l.status}</span></td>
                <td className="max-w-sm text-xs text-muted">{l.note || "—"}</td>
              </tr>
            ))}
            {!logs.length && <tr><td colSpan={5} className="py-10 text-center text-muted">Nenhum envio ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
