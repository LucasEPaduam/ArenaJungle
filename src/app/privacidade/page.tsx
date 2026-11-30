import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { SITE } from "@/config/site";

export const metadata = { title: "Política de privacidade" };

export default function Privacidade() {
  return (
    <>
      <SiteHeader />
      <main className="wrap max-w-3xl space-y-5 py-12 text-sm leading-relaxed">
        <p className="rounded-md bg-[color-mix(in_srgb,var(--soon)_18%,transparent)] p-3 font-semibold text-[var(--soon)]">
          Texto modelo redigido pela equipe técnica. Precisa de revisão jurídica antes do uso real.
        </p>
        <h1 className="h-display text-5xl">Política de privacidade</h1>
        <p>A {SITE.legalName} (CNPJ {SITE.cnpj}) trata seus dados pessoais conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
        <h2 className="h-display text-2xl">Quais dados coletamos</h2>
        <p>Nome, CPF, data de nascimento, endereço, WhatsApp, e-mail, contato de emergência, objetivo e experiência de treino, e <strong>informações de saúde</strong> (dado pessoal sensível). Quando alguém paga por dependentes, guardamos os dados dessa pessoa (o pagador) e, de cada dependente, nome, data de nascimento, CPF e informações de saúde. Quem paga tem acesso, na área do aluno, aos dados dos dependentes que paga.</p>
        <h2 className="h-display text-2xl">Para que usamos</h2>
        <p>Gerir sua matrícula e mensalidades, entrar em contato sobre pagamentos, garantir a segurança e a adequação dos treinos à sua condição de saúde e atender obrigações legais. O uso de imagem é opcional e pode ser retirado a qualquer momento.</p>
        <h2 className="h-display text-2xl">Quem acessa</h2>
        <p>Somente a equipe autorizada da Arena. Dados de saúde e documentos têm acesso restrito. Não vendemos seus dados.</p>
        <h2 className="h-display text-2xl">Seus direitos</h2>
        <p>Você pode pedir acesso, correção, exclusão, portabilidade e informação sobre o tratamento dos seus dados pela sua área do aluno ou escrevendo para {SITE.lgpdEmail}.</p>
      </main>
      <SiteFooter />
    </>
  );
}
