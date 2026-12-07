import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { destinationFor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/repo";
import { DEMO_COOKIE, getSession, supabaseAuthClient } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** Há alguém logado (mesmo sem matrícula ativa)? Só é consultado quando getSession() não achou acesso. */
async function isSignedIn() {
  if (!isSupabaseConfigured()) return Boolean((await cookies()).get(DEMO_COOKIE)?.value);
  const { data } = await (await supabaseAuthClient()).auth.getUser();
  return Boolean(data.user);
}

/** Encaminha cada perfil para a sua área. Visitante sem login vai ao /entrar sem mensagem. */
export default async function Painel() {
  const session = await getSession();
  redirect(destinationFor(session, session ? true : await isSignedIn()));
}
