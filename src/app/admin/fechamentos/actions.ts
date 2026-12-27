"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import type { BookingOutcome } from "@/lib/bookingService";
import { createClosure, editClosureMessage, reopenClosure } from "@/lib/closureService";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

const PAGE = "/admin/fechamentos";
const FAILED = "Não foi possível concluir agora. Confira se a migração 0007 foi aplicada e tente novamente.";
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function finish(run: () => Promise<BookingOutcome>): Promise<never> {
  let out: BookingOutcome;
  try {
    out = await run();
  } catch {
    out = { ok: false, message: FAILED };
  }
  revalidatePath(PAGE);
  redirect(flash(PAGE, out.ok ? "ok" : "erro", out.message));
}

export async function fechar(fd: FormData) {
  const admin = await requireAdmin();
  // só pelo botão de confirmação, depois da lista de afetados
  if (txt(fd, "confirmar") !== "1") redirect(PAGE);
  const times = fd.getAll("aula").map(String);
  await finish(() => createClosure({
    startDate: txt(fd, "de"), endDate: txt(fd, "ate"), times: txt(fd, "modo") === "aulas" ? times : null, message: txt(fd, "msg"),
  }, admin.email));
}

export async function editarMensagem(fd: FormData) {
  const admin = await requireAdmin();
  await finish(() => editClosureMessage(txt(fd, "id"), txt(fd, "msg"), admin.email));
}

export async function reabrir(fd: FormData) {
  const admin = await requireAdmin();
  if (txt(fd, "confirmar") !== "1") redirect(PAGE);
  await finish(() => reopenClosure(txt(fd, "id"), admin.email));
}

export async function salvarAntecedencia(fd: FormData) {
  const admin = await requireAdmin();
  const days = Math.round(Number(txt(fd, "dias")));
  if (!txt(fd, "dias") || !(days >= 0 && days <= 60)) redirect(flash(PAGE, "erro", "Informe de 0 a 60 dias."));
  const r = repo();
  await r.saveSettings({ ...(await r.getSettings()), closureNoticeDays: days });
  await r.addAudit({ actor: admin.email, action: "config.salva", detail: "antecedência do aviso de fechamento" });
  revalidatePath(PAGE);
  redirect(flash(PAGE, "ok", "Antecedência salva."));
}
