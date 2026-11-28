import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, repo } from "./repo";

export type Session =
  | { role: "admin"; email: string; name: string }
  | { role: "student"; email: string; name: string; studentId: string };

export const DEMO_COOKIE = "aj_demo";

/** Login de demonstração: nunca em produção, a menos que ALLOW_DEMO=1 (evita deixar o painel aberto por engano). */
export const demoAllowed = () => process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO === "1";

export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
}

/** Cliente Supabase com a sessão do usuário (cookies). Só existe fora do modo demo. */
export async function supabaseAuthClient() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          /* chamado de Server Component: o cookie é renovado na próxima ação/rota */
        }
      },
    },
  });
}

export async function getSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) {
    if (!demoAllowed()) return null;
    const v = (await cookies()).get(DEMO_COOKIE)?.value;
    if (v === "admin") return { role: "admin", email: "admin@demo", name: "Equipe Arena (demo)" };
    if (v?.startsWith("student:")) {
      const s = await repo().getStudent(v.slice(8));
      if (s) return { role: "student", email: s.email, name: s.name, studentId: s.id };
    }
    return null;
  }
  const supa = await supabaseAuthClient();
  const { data } = await supa.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) return null;
  if (adminEmails().includes(email)) return { role: "admin", email, name: "Equipe Arena" };
  const s = await repo().findStudentByEmail(email);
  // Pré-cadastro (sem entrada confirmada) ainda não tem acesso à área do aluno.
  if (s && s.entryDate) return { role: "student", email, name: s.name, studentId: s.id };
  return null;
}

export async function requireAdmin() {
  const s = await getSession();
  if (!s) redirect("/entrar");
  if (s.role !== "admin") redirect("/aluno");
  return s;
}

export async function requireStudent() {
  const s = await getSession();
  if (!s) redirect("/entrar");
  if (s.role !== "student") redirect("/admin");
  return s;
}
