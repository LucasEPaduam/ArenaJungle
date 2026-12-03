"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { cancelReservation, reserveClass } from "@/lib/bookingService";
import { repo } from "@/lib/repo";
import { requireStudent, resolveStudentId } from "@/lib/session";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Aluno da família escolhido no formulário (sempre validado contra a sessão) e o endereço de volta. */
async function who(fd: FormData) {
  const me = await requireStudent();
  const id = resolveStudentId(me, txt(fd, "aluno"));
  const dia = txt(fd, "dia") === "amanha" ? "amanha" : "hoje";
  return { id, actor: `aluno:${me.studentId}`, back: `/aluno/aulas?aluno=${id}&dia=${dia}` };
}

export async function reservarAula(fd: FormData) {
  const { id, actor, back } = await who(fd);
  const out = await reserveClass({ actor: "aluno", actorLabel: actor, studentId: id, date: txt(fd, "data"), time: txt(fd, "hora") });
  revalidatePath("/aluno/aulas");
  redirect(flash(back, out.ok ? "ok" : "erro", out.message));
}

export async function cancelarAula(fd: FormData) {
  const { id, actor, back } = await who(fd);
  const reservation = await repo().getReservation(txt(fd, "reserva"));
  // só cancela check-in do aluno escolhido (que já foi validado contra a família da sessão)
  if (!reservation || reservation.studentId !== id) redirect(flash(back, "erro", "Check-in não encontrado."));
  const out = await cancelReservation(reservation, actor);
  revalidatePath("/aluno/aulas");
  redirect(flash(back, out.ok ? "ok" : "erro", out.message));
}
