import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/repo";
import { supabaseAuthClient } from "@/lib/session";

/** Recebe o link enviado por e-mail pelo Supabase (rota antiga do login por link) e troca o código por uma sessão (cookie). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (isSupabaseConfigured() && code) {
    const supa = await supabaseAuthClient();
    const { error } = await supa.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/painel", url.origin));
  }
  return NextResponse.redirect(new URL("/entrar?erro=" + encodeURIComponent("Link inválido ou expirado. Use \"Primeiro acesso\" ou \"Esqueci minha senha\" para receber um novo e-mail."), url.origin));
}
