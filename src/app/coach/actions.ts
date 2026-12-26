"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { coachChange, coachConfirmAll, coachInclude, coachPresence } from "@/lib/coachService";
import { isValidISO } from "@/lib/dates";
import { repo } from "@/lib/repo";
import { requireCoach } from "@/lib/session";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Volta para o mesmo dia, com a aula aberta. */
const back = (date: string, time: string) => `/coach?data=${date}&abrir=${encodeURIComponent(time)}`;
const dateOf = (fd: FormData) => (isValidISO(txt(fd, "data")) ? txt(fd, "data") : "");

/** Todas as ações exigem sessão de coach; o dia e a permissão são conferidos em coachService. */
const actor = async () => `coach:${(await requireCoach()).coachId}`;

async function reservationOf(fd: FormData) {
  const reservation = await repo().getReservation(txt(fd, "reserva"));
  if (!reservation) redirect(flash("/coach", "erro", "Check-in não encontrado."));
  return reservation;
}

export async function incluir(fd: FormData) {
  const actorLabel = await actor();
  const date = dateOf(fd);
  const time = txt(fd, "hora");
  if (!date) redirect("/coach");
  const studentId = txt(fd, "aluno");
  const out = await coachInclude({ date, time, studentId: studentId || null, guestName: txt(fd, "visitante"), actorLabel });
  revalidatePath("/coach");
  if (out.ok) redirect(flash(back(date, time), "ok", out.message));
  if (out.needsConfirm) {
    // só o admin pode forçar: a aula mostra o motivo e a orientação
    const q = new URLSearchParams({ data: date, abrir: time, aviso: out.message, cs: studentId });
    redirect(`/coach?${q}`);
  }
  redirect(flash(back(date, time), "erro", out.message));
}

/** Confirma ("confirmar") ou desfaz ("desfazer") a presença de um check-in. */
export async function presenca(fd: FormData) {
  const actorLabel = await actor();
  const mode = txt(fd, "acao");
  if (mode !== "confirmar" && mode !== "desfazer") redirect("/coach");
  const reservation = await reservationOf(fd);
  const out = await coachPresence(reservation, mode, actorLabel);
  revalidatePath("/coach");
  redirect(flash(back(reservation.classDate, reservation.classTime), out.ok ? "ok" : "erro", out.message));
}

export async function confirmarTodos(fd: FormData) {
  const actorLabel = await actor();
  const date = dateOf(fd);
  const time = txt(fd, "hora");
  if (!date) redirect("/coach");
  const out = await coachConfirmAll(date, time, actorLabel);
  revalidatePath("/coach");
  redirect(flash(back(date, time), out.ok ? "ok" : "erro", out.message));
}

/** Marcar ou desmarcar falta. */
export async function falta(fd: FormData) {
  const actorLabel = await actor();
  const reservation = await reservationOf(fd);
  const out = await coachChange(reservation, txt(fd, "acao"), actorLabel);
  revalidatePath("/coach");
  redirect(flash(back(reservation.classDate, reservation.classTime), out.ok ? "ok" : "erro", out.message));
}
