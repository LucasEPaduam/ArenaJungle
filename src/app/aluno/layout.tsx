import { Shell } from "@/components/Shell";
import { isSupabaseConfigured } from "@/lib/repo";
import { requireStudent } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Área do aluno", template: "%s · Área do aluno" }, robots: { index: false, follow: false } };

export default async function AlunoLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStudent();
  return (
    <Shell area="Área do aluno" user={s.name} demo={!isSupabaseConfigured()}
      nav={[
        { href: "/aluno", label: "Meu plano", exact: true },
        { href: "/aluno/aulas", label: "Aulas" },
        { href: "/aluno/checkins", label: "Meus check-ins" },
        { href: "/aluno/historico", label: "Histórico" },
        { href: "/aluno/dados", label: "Meus dados" },
        { href: "/aluno/privacidade", label: "Privacidade" },
      ]}>
      {children}
    </Shell>
  );
}
