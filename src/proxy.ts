/**
 * SÓ renova a sessão do Supabase: quando o token de acesso vence, grava os cookies novos antes de a
 * página renderizar (Server Components não conseguem gravar cookies).
 * Não autoriza nada: os guardas continuam em requireAdmin() / requireStudent().
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // modo demo (mesma condição de isSupabaseConfigured) ou visitante sem sessão: nada a fazer
  if (!url || !anon || !process.env.SUPABASE_SERVICE_ROLE_KEY) return response;
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;

  const supa = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
  // getSession só vai à rede se o token venceu (ou está quase vencendo)
  await supa.auth.getSession();
  return response;
}

/** Apenas as áreas logadas: a landing page, o cadastro e os arquivos estáticos ficam de fora. */
export const config = {
  matcher: ["/admin/:path*", "/aluno/:path*", "/coach/:path*", "/painel", "/auth/definir-senha"],
};
