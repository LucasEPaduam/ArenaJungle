import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Encaminha cada perfil para a sua área. */
export default async function Painel() {
  const s = await getSession();
  if (!s) redirect("/entrar?erro=" + encodeURIComponent("Não encontramos uma matrícula ativa para este e-mail. Fale com a recepção."));
  redirect(s.role === "admin" ? "/admin" : "/aluno");
}
