import Link from "next/link";
import { createStudentAction } from "../../actions";
import { PayerFields } from "@/components/PayerFields";
import { Flash, PageTitle } from "@/components/ui";
import { loadBase } from "@/lib/services";
import { requireAdmin } from "@/lib/session";
import { CHANNELS, PAYMENT_METHODS } from "@/lib/types";

export const metadata = { title: "Novo aluno" };

export default async function NovoAluno({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const { r, plans } = await loadBase();
  const payers = await r.listPayers();
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin" className="text-link underline">← Clientes</Link></p>
      <PageTitle title="Novo aluno" sub="Cadastro direto na recepção. Para ficha completa, use o cadastro online." />
      <Flash erro={sp.erro} />
      <form action={createStudentAction} className="card max-w-3xl space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="name">Nome completo *</label><input id="name" name="name" className="input" required /></div>
          <div><label className="label" htmlFor="whatsapp">WhatsApp do aluno</label><input id="whatsapp" name="whatsapp" className="input" inputMode="tel" placeholder="(92) 90000-0000" /><p className="hint">Obrigatório quando o próprio aluno paga.</p></div>
          <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" className="input" /></div>
          <div><label className="label" htmlFor="entryDate">Data de entrada</label><input id="entryDate" name="entryDate" className="input" placeholder="dd/mm/aaaa ou só o dia" /><p className="hint">Em branco = aguardando matrícula.</p></div>
          <div><label className="label" htmlFor="planId">Plano *</label><select id="planId" name="planId" className="input" required defaultValue=""><option value="" disabled>Selecione</option>{plans.map((p) => <option key={p.id}>{p.id}</option>)}</select></div>
          <div><label className="label" htmlFor="channel">Canal de venda</label><select id="channel" name="channel" className="input" defaultValue="VENDA DIRETA">{CHANNELS.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="label" htmlFor="paymentMethod">Forma de pagamento</label><select id="paymentMethod" name="paymentMethod" className="input" defaultValue=""><option value="">(em branco)</option>{PAYMENT_METHODS.map((c) => <option key={c}>{c}</option>)}</select></div>
        </div>
        <PayerFields payers={payers} />
        <div><label className="label" htmlFor="notes">Observações</label><textarea id="notes" name="notes" rows={2} className="input" /></div>
        <button className="btn btn-primary">Cadastrar aluno</button>
      </form>
    </>
  );
}
