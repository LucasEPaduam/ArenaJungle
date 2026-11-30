import Link from "next/link";
import { MemberTabs } from "@/components/MemberTabs";
import { Flash, PageTitle } from "@/components/ui";
import { formatBR } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireStudent, resolveStudentId } from "@/lib/session";
import { createPrivacyRequest, setImageConsent } from "../actions";

export const metadata = { title: "Privacidade" };

export default async function Privacidade({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; aluno?: string }> }) {
  const sp = await searchParams;
  const me = await requireStudent();
  const r = repo();
  const members = (await r.listStudents()).filter((x) => me.familyIds.includes(x.id));
  const s = members.find((x) => x.id === resolveStudentId(me, sp.aluno))!;
  const reqs = await r.listPrivacyRequests(s.id);
  return (
    <>
      <PageTitle title="Privacidade" sub="Seus direitos sobre os seus dados pessoais (LGPD)." />
      <Flash ok={sp.ok} erro={sp.erro} />
      <MemberTabs members={members} selected={s.id} path="/aluno/privacidade" />
      <div key={s.id} className="grid max-w-4xl gap-5 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="h-display text-2xl">Uso de imagem</h2>
          <p className="mt-2 text-sm text-muted">Hoje: <strong className="text-fg">{s.imageConsent === true ? "você autoriza" : s.imageConsent === false ? "você não autoriza" : "não informado"}</strong>. Recusar não afeta a sua matrícula.</p>
          <form action={setImageConsent} className="mt-4 flex gap-2">
            <input type="hidden" name="aluno" value={s.id} />
            <button name="consent" value="autorizo" className="btn btn-ghost btn-sm">Autorizar</button>
            <button name="consent" value="nao" className="btn btn-ghost btn-sm">Retirar autorização</button>
          </form>
        </section>
        <section className="card p-6">
          <h2 className="h-display text-2xl">Pedir à Arena</h2>
          <form action={createPrivacyRequest} className="mt-3 space-y-3">
            <input type="hidden" name="aluno" value={s.id} />
            <select name="kind" className="input" required defaultValue="">
              <option value="" disabled>O que você precisa?</option>
              <option value="ACESSO">Acessar uma cópia dos meus dados</option>
              <option value="CORREÇÃO">Corrigir dados incorretos</option>
              <option value="EXCLUSÃO">Excluir meus dados</option>
            </select>
            <textarea name="message" rows={2} className="input" placeholder="Detalhes (opcional)" />
            <button className="btn btn-olive btn-sm">Enviar pedido</button>
          </form>
        </section>
      </div>
      {!!reqs.length && (
        <section className="card mt-5 max-w-4xl overflow-x-auto">
          <table className="tbl"><thead><tr><th>Data</th><th>Pedido</th><th>Situação</th></tr></thead>
            <tbody>{reqs.map((q) => <tr key={q.id}><td>{formatBR(q.createdAt)}</td><td>{q.kind}</td><td><span className={`badge ${q.status === "ATENDIDO" ? "b-ok" : "b-soon"}`}>{q.status}</span></td></tr>)}</tbody></table>
        </section>
      )}
      <p className="mt-5 text-sm text-muted">Leia a <Link href="/privacidade" className="font-semibold text-link underline">política de privacidade</Link>.</p>
    </>
  );
}
