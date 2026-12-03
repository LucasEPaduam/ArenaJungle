import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { SiteHeader } from "@/components/SiteChrome";
import { SAVE_ERRORS, type SaveError } from "@/lib/auth";
import { RECOVERY_COOKIE, validRecoveryMark } from "@/lib/recoveryMark";
import { isSupabaseConfigured } from "@/lib/repo";
import { supabaseAuthClient } from "@/lib/session";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata = { title: "Definir senha", robots: { index: false } };
export const dynamic = "force-dynamic";

/** E-mail de quem já validou o link nos últimos minutos (para tentar de novo), ou null. */
async function recoveryEmail() {
  const supa = await supabaseAuthClient();
  const { data } = await supa.auth.getUser();
  if (!data.user) return null;
  const mark = (await cookies()).get(RECOVERY_COOKIE)?.value;
  return validRecoveryMark(mark, data.user.id, process.env.SUPABASE_SERVICE_ROLE_KEY!) ? (data.user.email ?? "") : null;
}

export default async function DefinirSenha({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string; motivo?: string; invalido?: string }> }) {
  if (!isSupabaseConfigured()) redirect("/entrar");
  const sp = await searchParams;
  // Abrir a página NÃO usa o link (leitores de e-mail abrem links sozinhos): só o envio do formulário.
  const tokenHash = sp.type === "recovery" && typeof sp.token_hash === "string" ? sp.token_hash : undefined;
  const email = tokenHash || sp.invalido ? null : await recoveryEmail();
  const motivo = sp.motivo && Object.hasOwn(SAVE_ERRORS, sp.motivo) ? SAVE_ERRORS[sp.motivo as SaveError] : undefined;

  return (
    <>
      <SiteHeader />
      <main className="wrap grid min-h-[70dvh] place-items-center py-12">
        <div className="card w-full max-w-md p-7">
          <div className="mb-5 flex justify-center"><Logo mark className="h-16" /></div>
          {tokenHash || email !== null ? (
            <>
              <h1 className="h-display text-center text-4xl">Definir senha</h1>
              <NewPasswordForm tokenHash={tokenHash} email={email ?? undefined} initialError={motivo} />
            </>
          ) : (
            <>
              <h1 className="h-display text-center text-4xl">Link inválido</h1>
              <p role="alert" className="mt-4 text-center text-sm">Este link é inválido, venceu ou já foi usado. Peça um novo para definir sua senha.</p>
              <Link href="/entrar/senha" className="btn btn-primary mt-5 w-full">Pedir outro link</Link>
              <p className="mt-6 text-center text-sm">
                <Link href="/entrar" className="font-semibold text-link underline">Voltar para o login</Link>
              </p>
            </>
          )}
        </div>
      </main>
    </>
  );
}
