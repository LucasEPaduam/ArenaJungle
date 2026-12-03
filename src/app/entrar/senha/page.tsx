import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { SiteHeader } from "@/components/SiteChrome";
import { isSupabaseConfigured } from "@/lib/repo";
import { PasswordRequestForm } from "./PasswordRequestForm";

export const metadata = { title: "Senha de acesso" };
export const dynamic = "force-dynamic";

export default async function Senha({ searchParams }: { searchParams: Promise<{ modo?: string }> }) {
  if (!isSupabaseConfigured()) redirect("/entrar");
  const first = (await searchParams).modo === "primeiro";
  return (
    <>
      <SiteHeader />
      <main className="wrap grid min-h-[70dvh] place-items-center py-12">
        <div className="card w-full max-w-md p-7">
          <div className="mb-5 flex justify-center"><Logo mark className="h-16" /></div>
          <h1 className="h-display text-center text-4xl">{first ? "Primeiro acesso" : "Esqueci minha senha"}</h1>
          <p className="mt-3 text-center text-sm text-muted">
            {first
              ? "Informe o e-mail do seu cadastro. Você receberá uma mensagem para criar sua senha."
              : "Informe o e-mail do seu cadastro. Você receberá uma mensagem para criar uma nova senha."}
          </p>
          <PasswordRequestForm />
          <p className="mt-6 text-center text-sm">
            <Link href="/entrar" className="font-semibold text-link underline">Voltar para o login</Link>
          </p>
        </div>
      </main>
    </>
  );
}
