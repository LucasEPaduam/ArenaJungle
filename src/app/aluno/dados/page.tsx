import { MemberTabs } from "@/components/MemberTabs";
import { Flash, PageTitle } from "@/components/ui";
import { repo } from "@/lib/repo";
import { requireStudent, resolveStudentId } from "@/lib/session";
import { updateMyData } from "../actions";

export const metadata = { title: "Meus dados" };

export default async function Dados({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string; aluno?: string }> }) {
  const sp = await searchParams;
  const me = await requireStudent();
  const r = repo();
  const members = (await r.listStudents()).filter((x) => me.familyIds.includes(x.id));
  const s = members.find((x) => x.id === resolveStudentId(me, sp.aluno))!;
  const dependent = !!s.payerId;
  const priv = await r.getPrivate(s.id);
  const F = (label: string, name: string, value: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={value} className="input" {...extra} /></div>
  );
  return (
    <>
      <PageTitle title="Meus dados" sub="Mantenha seus contatos e informações de saúde atualizados." />
      <Flash ok={sp.ok} erro={sp.erro} />
      <MemberTabs members={members} selected={s.id} path="/aluno/dados" />
      <form key={s.id} action={updateMyData} className="card max-w-3xl space-y-4 p-6">
        <input type="hidden" name="aluno" value={s.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div><p className="label">Nome</p><p className="input bg-surface-2">{s.name}</p><p className="hint">Para corrigir o nome ou o CPF, fale com a recepção.</p></div>
          {F(dependent ? "WhatsApp (opcional)" : "WhatsApp", "whatsapp", s.whatsapp, { inputMode: "tel", required: !dependent })}
          {F(dependent ? "E-mail (opcional)" : "E-mail", "email", s.email, { type: "email", required: !dependent })}
          {(!dependent || !!priv?.address) && F("Endereço", "address", priv?.address ?? "")}
          {F("Contato de emergência (nome)", "emergencyName", s.emergencyName)}
          {F("Contato de emergência (telefone)", "emergencyPhone", s.emergencyPhone, { inputMode: "tel" })}
        </div>
        <div>
          <label className="label" htmlFor="health">Lesões, saúde e medicamentos</label>
          <textarea id="health" name="health" rows={3} defaultValue={s.health} className="input" />
          <p className="hint">Informe qualquer mudança: ela ajuda o coach a adaptar o seu treino.</p>
        </div>
        <button className="btn btn-primary">Salvar alterações</button>
      </form>
    </>
  );
}
