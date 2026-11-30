import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { loadBase } from "@/lib/services";
import { RegistrationForm } from "./RegistrationForm";

export const metadata = { title: "Matrícula online" };
export const dynamic = "force-dynamic";

export default async function Cadastro({ searchParams }: { searchParams: Promise<{ plano?: string }> }) {
  const sp = await searchParams;
  const { plans } = await loadBase();
  return (
    <>
      <SiteHeader />
      <main className="wrap max-w-3xl py-12">
        <p className="eyebrow">Matrícula online</p>
        <h1 className="h-display mt-2 text-5xl sm:text-6xl">Ficha de cadastro</h1>
        <p className="mt-3 text-muted">Cerca de 3 minutos. Quem preenche pode se cadastrar e também cadastrar dependentes: as cobranças vão juntas para ele. Campos com * são obrigatórios.</p>
        <div className="mt-12"><RegistrationForm plans={plans} preselect={sp.plano} /></div>
      </main>
      <SiteFooter />
    </>
  );
}
