import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { resolveStudentId, studentAccess, type StudentAccess } from "./access";
import { isSupabaseConfigured, repo } from "./repo";
import type { Student } from "./types";

export type Session =
  | { role: "admin"; email: string; name: string }
  | ({ role: "student"; email: string } & StudentAccess);

export const DEMO_COOKIE = "aj_demo";
export { resolveStudentId };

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

/** Aluno (pelo próprio e-mail) e/ou responsável (pelo e-mail do pagador). */
async function studentSession(email: string, own: Student | null): Promise<Session | null> {
  const r = repo();
  const payers = await r.findPayersByEmail(email);
  const students = payers.length ? await r.listStudents() : [];
  const access = studentAccess(email, own, payers, students);
  return access ? { role: "student", email, ...access } : null;
}

export async function getSession(): Promise<Session | null> {
  if (!isSupabaseConfigured()) {
    if (!demoAllowed()) return null;
    const v = (await cookies()).get(DEMO_COOKIE)?.value;
    if (v === "admin") return { role: "admin", email: "admin@demo", name: "Equipe Arena (demo)" };
    if (v?.startsWith("student:")) {
      const s = await repo().getStudent(v.slice(8));
      if (s) return studentSession(s.email, s);
    }
    if (v?.startsWith("payer:")) {
      const p = (await repo().listPayers()).find((x) => x.id === v.slice(6));
      if (p) return studentSession(p.email, await repo().findStudentByEmail(p.email));
    }
    return null;
  }
  const supa = await supabaseAuthClient();
  const { data } = await supa.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) return null;
  if (adminEmails().includes(email)) return { role: "admin", email, name: "Equipe Arena" };
  // Pré-cadastro (sem entrada confirmada) ainda não tem acesso à área do aluno.
  return studentSession(email, await repo().findStudentByEmail(email));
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
