import { PageTitle } from "@/components/ui";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Auditoria" };

export default async function Auditoria() {
  await requireAdmin();
  const log = await repo().listAudit(200);
  return (
    <>
      <PageTitle title="Auditoria" sub="Quem alterou o quê (últimos 200 eventos)." />
      <div className="card overflow-x-auto">
        <table className="tbl min-w-[640px]">
          <thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Detalhe</th></tr></thead>
          <tbody>
            {log.map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap">{new Date(a.at).toLocaleString("pt-BR", { timeZone: "America/Manaus" })}</td>
                <td>{a.actor}</td><td><code className="text-xs">{a.action}</code></td><td className="text-muted">{a.detail}</td>
              </tr>
            ))}
            {!log.length && <tr><td colSpan={4} className="py-10 text-center text-muted">Sem eventos ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
