import { Shell } from "@/components/Shell";
import { isSupabaseConfigured, repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";
import { loadBase } from "@/lib/services";
import { buildRows } from "@/lib/rules";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Administração", template: "%s · Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const r = repo();
  const { plans, settings, today } = await loadBase();
  const [students, payments, plan, privacy] = await Promise.all([r.listStudents(), r.listPayments(), r.listPlanChanges(), r.listPrivacyRequests()]);
  const rows = buildRows(students, payments, plans, settings, today);
  const pre = rows.filter((x) => x.d.situation === "PRÉ-CADASTRO").length;
  const pend = plan.filter((x) => x.status === "PENDENTE").length + privacy.filter((x) => x.status === "PENDENTE").length;
  const due = rows.filter((x) => x.d.situation === "ATIVO" && x.d.message && x.d.message < 5).length;

  return (
    <Shell area="Administração" user={me.name} demo={!isSupabaseConfigured()}
      nav={[
        { href: "/admin", label: "Clientes", exact: true },
        { href: "/admin/aulas", label: "Aulas" },
        { href: "/admin/checkins", label: "Check-ins" },
        { href: "/admin/galeria", label: "Galeria" },
        { href: "/admin/fechamentos", label: "Fechamentos" },
        { href: "/admin/coaches", label: "Coaches" },
        { href: "/admin/cobranca", label: "Cobrança", badge: due },
        { href: "/admin/entradas", label: "Entradas" },
        { href: "/admin/relatorio", label: "Relatório" },
        { href: "/admin/inativos", label: "Inativos" },
        { href: "/admin/cadastros", label: "Cadastro online", badge: pre },
        { href: "/admin/solicitacoes", label: "Solicitações", badge: pend },
        { href: "/admin/configuracoes", label: "Configurações" },
        { href: "/admin/auditoria", label: "Auditoria" },
      ]}>
      {children}
    </Shell>
  );
}
