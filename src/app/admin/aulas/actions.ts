"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { adminChange, confirmAllPresence, confirmPresence, isAdminChange, reserveClass, undoPresence } from "@/lib/bookingService";
import { isValidISO } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Volta para o mesmo dia, com a aula aberta. */
const back = (date: string, time: string) => `/admin/aulas?data=${date}&abrir=${encodeURIComponent(time)}`;
const dateOf = (fd: FormData) => (isValidISO(txt(fd, "data")) ? txt(fd, "data") : "");

/** Inclui aluno cadastrado ou visitante. Avisos (limites, modalidade, plano vencido) pedem confirmação; vagas e duplicidade nunca. */
export async function incluirNaAula(fd: FormData) {
  const admin = await requireAdmin();
  const date = dateOf(fd);
  const time = txt(fd, "hora");
  if (!date) redirect("/admin/aulas");
  const studentId = txt(fd, "aluno");
  const guest = txt(fd, "visitante");
  const out = await reserveClass({
    actor: "admin", actorLabel: admin.email, date, time, studentId: studentId || null, guestName: guest, force: txt(fd, "forcar") === "1",
  });
  revalidatePath("/admin/aulas");
  if (out.ok) redirect(flash(back(date, time), "ok", out.message));
  if (out.needsConfirm) {
    // a página mostra o aviso e um botão "Incluir mesmo assim" com os mesmos dados
    const q = new URLSearchParams({ data: date, abrir: time, aviso: out.message, cs: studentId, cg: guest });
    redirect(`/admin/aulas?${q}`);
  }
  redirect(flash(back(date, time), "erro", out.message));
}

/** Confirma ("confirmar") ou desfaz ("desfazer") a presença de um check-in. */
export async function presencaReserva(fd: FormData) {
  const admin = await requireAdmin();
  const date = dateOf(fd);
  const mode = txt(fd, "acao");
  if (!date || (mode !== "confirmar" && mode !== "desfazer")) redirect("/admin/aulas");
  const reservation = await repo().getReservation(txt(fd, "reserva"));
  if (!reservation) redirect(flash(`/admin/aulas?data=${date}`, "erro", "Check-in não encontrado."));
  const out = mode === "confirmar" ? await confirmPresence(reservation, admin.email) : await undoPresence(reservation, admin.email);
  revalidatePath("/admin/aulas");
  redirect(flash(back(reservation.classDate, reservation.classTime), out.ok ? "ok" : "erro", out.message));
}

export async function confirmarTodos(fd: FormData) {
  const admin = await requireAdmin();
  const date = dateOf(fd);
  const time = txt(fd, "hora");
  if (!date) redirect("/admin/aulas");
  const out = await confirmAllPresence(date, time, admin.email);
  revalidatePath("/admin/aulas");
  redirect(flash(back(date, time), out.ok ? "ok" : "erro", out.message));
}

export async function alterarReserva(fd: FormData) {
  const admin = await requireAdmin();
  const date = dateOf(fd);
  const change = txt(fd, "acao");
  if (!date || !isAdminChange(change)) redirect("/admin/aulas");
  const reservation = await repo().getReservation(txt(fd, "reserva"));
  if (!reservation) redirect(flash(`/admin/aulas?data=${date}`, "erro", "Check-in não encontrado."));
  // abonar e remover só com o botão de confirmação
  if ((change === "abonar" || change === "remover") && txt(fd, "confirmar") !== "1") redirect(back(reservation.classDate, reservation.classTime));
  const out = await adminChange(reservation, change, admin.email);
  revalidatePath("/admin/aulas");
  redirect(flash(back(reservation.classDate, reservation.classTime), out.ok ? "ok" : "erro", out.message));
}
