/**
 * Regras do login por e-mail e senha. Sem rede e sem Next: tudo o que depende de fora chega por parâmetro.
 * Quem pode entrar: e-mails de ADMIN_EMAILS, aluno com matrícula confirmada e responsável/pagador.
 */
import { studentAccess, type StudentAccess } from "./access";
import type { Repo } from "./repo/types";
import type { Student } from "./types";

export type Session =
  | { role: "admin"; email: string; name: string }
  | { role: "coach"; email: string; name: string; coachId: string }
  | ({ role: "student"; email: string } & StudentAccess);

type Lookup = Pick<Repo, "findStudentByEmail" | "findPayersByEmail" | "listStudents" | "findCoachByEmail">;

/** Aluno (pelo próprio e-mail) e/ou responsável (pelo e-mail do pagador). */
export async function studentSession(email: string, own: Student | null, r: Lookup): Promise<Session | null> {
  const payers = await r.findPayersByEmail(email);
  const students = payers.length ? await r.listStudents() : [];
  const access = studentAccess(email, own, payers, students);
  return access ? { role: "student", email, ...access } : null;
}

/** Coach pelo e-mail. Se a tabela não existir (migração 0006) ou a consulta falhar, ninguém é coach e o login segue. */
async function coachSession(email: string, r: Lookup): Promise<Session | null> {
  try {
    const coach = await r.findCoachByEmail(email);
    return coach ? { role: "coach", email, name: coach.name, coachId: coach.id } : null;
  } catch {
    console.error("[coach] não foi possível consultar os coaches");
    return null;
  }
}

/** Que acesso um e-mail (já em minúsculas) tem. null = nenhum. Prioridade: admin, coach, aluno/responsável. */
export async function identify(email: string, admins: string[], r: Lookup): Promise<Session | null> {
  if (!email) return null;
  if (admins.includes(email)) return { role: "admin", email, name: "Equipe Arena" };
  const coach = await coachSession(email, r);
  if (coach) return coach;
  // Pré-cadastro (sem entrada confirmada) ainda não tem acesso à área do aluno.
  return studentSession(email, await r.findStudentByEmail(email), r);
}

export const NO_ACCESS_MESSAGE = "Não encontramos uma matrícula ativa para este e-mail. Fale com a recepção.";

const HOME: Record<Session["role"], string> = { admin: "/admin", coach: "/coach", student: "/aluno" };

/**
 * Para onde vai quem acabou de entrar. Sem acesso: com login feito (e-mail sem matrícula ativa) volta ao login com o aviso;
 * sem login nenhum (`signedIn` false, ex.: abriu o app instalado) volta ao login sem mensagem.
 */
export function destinationFor(session: Pick<Session, "role"> | null, signedIn = true): string {
  if (!session) return signedIn ? "/entrar?erro=" + encodeURIComponent(NO_ACCESS_MESSAGE) : "/entrar";
  return HOME[session.role];
}

export const normalizeEmail = (value: unknown) => String(value ?? "").trim().toLowerCase();
export const isEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email);

type AuthFailure = { status?: number; code?: string; message?: string };

export const isRateLimited = (e: AuthFailure) => e.status === 429 || e.code === "over_request_rate_limit";

export const LOGIN_ERROR = "E-mail ou senha incorretos";
export const RATE_LIMIT_ERROR = "Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.";

/** O erro do login nunca diz se o e-mail existe; só o excesso de tentativas é tratado à parte. */
export const loginErrorMessage = (e: AuthFailure) => (isRateLimited(e) ? RATE_LIMIT_ERROR : LOGIN_ERROR);

export const PASSWORD_REQUEST_NOTICE =
  "Se este e-mail estiver cadastrado, você receberá uma mensagem para criar sua senha. Verifique também o spam.";

export const MIN_PASSWORD = 8;
/** limite do bcrypt, usado pelo Supabase */
export const MAX_PASSWORD_BYTES = 72;

/** Mensagem do problema, ou null se a senha pode ser enviada. */
export function passwordProblem(password: string, confirmation: string): string | null {
  if (password.length < MIN_PASSWORD) return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return "A senha é longa demais. Use uma mais curta.";
  if (password !== confirmation) return "As duas senhas não são iguais.";
  return null;
}

/** Motivos de recusa ao salvar a senha (vão na URL: só estes códigos viram texto). */
export const SAVE_ERRORS = {
  fraca: "Essa senha foi recusada por ser fraca. Escolha outra, mais longa ou menos comum.",
  igual: "A nova senha precisa ser diferente da anterior.",
  falha: "Não foi possível salvar a senha agora. Tente novamente.",
} as const;
export type SaveError = keyof typeof SAVE_ERRORS;

export const saveErrorKey = (e: AuthFailure): SaveError =>
  e.code === "weak_password" ? "fraca" : e.code === "same_password" ? "igual" : "falha";

/** A API admin recusa criar quem já existe: isso é esperado (inclusive para usuários do link antigo). */
export const alreadyExists = (e: AuthFailure) =>
  e.code === "email_exists" || e.code === "user_already_exists" || /already (been )?registered/i.test(e.message ?? "");

export const passwordRedirectTo = (siteUrl: string | undefined) =>
  `${(siteUrl || "http://localhost:3000").replace(/\/+$/, "")}/auth/definir-senha`;

export interface PasswordRequestDeps {
  hasAccess: (email: string) => Promise<boolean>;
  ensureUser: (email: string) => Promise<void>;
  sendRecovery: (email: string) => Promise<void>;
}

/** Primeiro acesso / esqueci a senha: só quem tem direito a entrar gera usuário e e-mail. */
export async function processPasswordRequest(email: string, deps: PasswordRequestDeps): Promise<void> {
  if (!(await deps.hasAccess(email))) return;
  await deps.ensureUser(email);
  await deps.sendRecovery(email);
}
