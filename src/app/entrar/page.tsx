import Link from "next/link";
import { Logo } from "@/components/Logo";
import { SiteHeader } from "@/components/SiteChrome";
import { isSupabaseConfigured, repo } from "@/lib/repo";
import { demoAllowed } from "@/lib/session";
import { demoLogin, sendMagicLink } from "./actions";

export const metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function Entrar({ searchParams }: { searchParams: Promise<{ erro?: string; enviado?: string }> }) {
  const sp = await searchParams;
  const live = isSupabaseConfigured();
  const students = !live && demoAllowed() ? (await repo().listStudents()).filter((s) => s.entryDate) : [];

  return (
    <>
      <SiteHeader />
      <main className="wrap grid min-h-[70dvh] place-items-center py-12">
        <div className="card w-full max-w-md p-7">
          <div className="mb-5 flex justify-center"><Logo mark className="h-16" /></div>
          <h1 className="h-display text-center text-4xl">Entrar</h1>

          {sp.erro && <p role="alert" className="mt-4 rounded-md bg-[color-mix(in_srgb,var(--overdue)_15%,transparent)] px-3 py-2 text-sm text-[var(--overdue)]">{sp.erro}</p>}

          {live ? (
            sp.enviado ? (
              <p className="mt-5 rounded-md bg-surface-2 p-4 text-sm">Enviamos um link de acesso para o seu e-mail. Abra-o neste aparelho para entrar. Se não chegar, confira o spam.</p>
            ) : (
              <form action={sendMagicLink} className="mt-5 space-y-4">
                <p className="text-center text-sm text-muted">Digite o e-mail do seu cadastro. Você receberá um link de acesso, sem senha.</p>
                <div>
                  <label className="label" htmlFor="email">E-mail</label>
                  <input id="email" name="email" type="email" required autoComplete="email" className="input" />
                </div>
                <button className="btn btn-primary w-full">Receber link de acesso</button>
              </form>
            )
          ) : !demoAllowed() ? (
            <p className="mt-5 text-sm text-muted">Login indisponível: configure o Supabase (veja o README).</p>
          ) : (
            <div className="mt-5 space-y-5">
              <p className="rounded-md bg-surface-2 p-3 text-xs text-muted">
                <strong className="text-fg">Modo demonstração.</strong> O Supabase ainda não está configurado: os dados são fictícios e ficam só em memória.
              </p>
              <form action={demoLogin}>
                <input type="hidden" name="who" value="admin" />
                <button className="btn btn-primary w-full">Entrar como administrador</button>
              </form>
              <form action={demoLogin} className="space-y-2">
                <label className="label" htmlFor="who">Ou entrar como aluno</label>
                <select id="who" name="who" className="input" defaultValue={students[0]?.id}>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name} — {s.planId}</option>)}
                </select>
                <button className="btn btn-olive w-full">Entrar como aluno</button>
              </form>
            </div>
          )}
          <p className="mt-6 text-center text-sm text-muted">
            Ainda não é aluno? <Link href="/cadastro" className="font-semibold text-link underline">Faça sua matrícula</Link>
          </p>
        </div>
      </main>
    </>
  );
}
