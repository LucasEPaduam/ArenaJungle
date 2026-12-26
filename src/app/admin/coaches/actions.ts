"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { normalizeEmail } from "@/lib/auth";
import { coachProblem } from "@/lib/coach";
import { repo } from "@/lib/repo";
import { adminEmails, requireAdmin } from "@/lib/session";
import { cleanName } from "@/lib/validators";

const PAGE = "/admin/coaches";
const FAILED = "Não foi possível concluir agora. Confira se a migração 0006 foi aplicada e tente novamente.";

export async function incluirCoach(fd: FormData) {
  const admin = await requireAdmin();
  const name = cleanName(String(fd.get("nome") ?? "")).slice(0, 80);
  const email = normalizeEmail(fd.get("email"));
  const r = repo();
  let error: string | null;
  try {
    error = await coachProblem(name, email, adminEmails(), r);
    if (!error) {
      const coach = await r.createCoach({ name, email });
      await r.addAudit({ actor: admin.email, action: "coach.incluido", detail: coach.id });
    }
  } catch {
    error = FAILED;
  }
  revalidatePath(PAGE);
  redirect(error ? flash(PAGE, "erro", error) : flash(PAGE, "ok", "Coach incluído. No primeiro acesso, ele cria a própria senha."));
}

export async function removerCoach(fd: FormData) {
  const admin = await requireAdmin();
  // só com o botão de confirmação
  if (fd.get("confirmar") !== "1") redirect(PAGE);
  const r = repo();
  let error: string | null = null;
  try {
    const coach = (await r.listCoaches()).find((c) => c.id === fd.get("coach"));
    if (!coach) error = "Coach não encontrado.";
    else {
      await r.deleteCoach(coach.id);
      await r.addAudit({ actor: admin.email, action: "coach.removido", detail: coach.id });
    }
  } catch {
    error = FAILED;
  }
  revalidatePath(PAGE);
  redirect(error ? flash(PAGE, "erro", error) : flash(PAGE, "ok", "Coach removido: o acesso foi cortado."));
}
