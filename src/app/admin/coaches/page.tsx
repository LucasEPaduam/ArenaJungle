import { CloseDetailsButton } from "@/components/CloseDetailsButton";
import { Flash, PageTitle } from "@/components/ui";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";
import type { Coach } from "@/lib/types";
import { incluirCoach, removerCoach } from "./actions";

export const metadata = { title: "Coaches" };

export default async function Coaches({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const title = <PageTitle title="Coaches" sub="Quem cuida das presenças: vê só as aulas, com nomes e planos." />;

  let coaches: Coach[];
  try {
    coaches = await repo().listCoaches();
  } catch {
    return (
      <>
        {title}
        <p role="status" className="card p-6 text-sm">
          O cadastro de coaches está indisponível: a migração <code>0006_coaches.sql</code> ainda não foi aplicada no Supabase (ou o banco não respondeu). As demais telas continuam funcionando.
        </p>
      </>
    );
  }

  return (
    <>
      {title}
      <Flash ok={sp.ok} erro={sp.erro} />
      <form action={incluirCoach} className="card mb-4 grid gap-2 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label className="label" htmlFor="nome">Nome</label>
          <input id="nome" name="nome" className="input" required maxLength={80} />
        </div>
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" className="input" required autoComplete="off" />
        </div>
        <button className="btn btn-olive max-md:min-h-11">Incluir coach</button>
      </form>

      {coaches.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Nenhum coach cadastrado.</p>
      ) : (
        <ul className="card px-4">
          {coaches.map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-line py-4 last:border-b-0">
              <div className="min-w-0 break-words">
                <p className="text-sm font-semibold">{c.name}</p>
                <p className="text-xs text-muted">{c.email}</p>
              </div>
              <details>
                <summary className="btn btn-ghost btn-sm max-md:min-h-11 cursor-pointer list-none">Remover</summary>
                <form action={removerCoach} className="b-soon mt-2 max-w-[16rem] rounded-md p-3 text-left text-xs">
                  <input type="hidden" name="coach" value={c.id} /><input type="hidden" name="confirmar" value="1" />
                  <p className="break-words">Remover <strong>{c.name}</strong>? O acesso é cortado na hora.</p>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <button className="btn btn-danger btn-sm max-md:min-h-11">Sim, remover</button>
                    <CloseDetailsButton>Cancelar</CloseDetailsButton>
                  </div>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
