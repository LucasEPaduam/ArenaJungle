"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { syncOwnPayer } from "@/lib/payers";
import { repo } from "@/lib/repo";
import { requireStudent, resolveStudentId } from "@/lib/session";
import type { PrivacyKind } from "@/lib/types";
import { cleanEmail, cleanName, normalizePhone } from "@/lib/validators";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Aluno escolhido no formulário, sempre validado contra a família da sessão. */
async function target(fd: FormData) {
  const me = await requireStudent();
  const id = resolveStudentId(me, txt(fd, "aluno"));
  return { id, actor: `aluno:${me.studentId}`, to: (path: string) => `${path}?aluno=${id}` };
}

export async function updateMyData(fd: FormData) {
  const { id, actor, to } = await target(fd);
  const r = repo();
  const before = await r.getStudent(id);
  if (!before) redirect("/aluno");
  const back = to("/aluno/dados");
  // dependente pode ficar sem contato próprio; quem paga por si não
  const optional = !!before.payerId;
  const email = cleanEmail(txt(fd, "email"));
  if ((email || !optional) && !/^\S+@\S+\.\S+$/.test(email)) redirect(flash(back, "erro", "E-mail inválido."));
  const phone = normalizePhone(txt(fd, "whatsapp"));
  if ((phone.value || !optional) && !phone.complete) redirect(flash(back, "erro", "WhatsApp incompleto: use DDD + número."));
  await syncOwnPayer(r, before, { email, whatsapp: phone.value });
  await r.updateStudent(id, {
    whatsapp: phone.value, email,
    emergencyName: cleanName(txt(fd, "emergencyName")), emergencyPhone: normalizePhone(txt(fd, "emergencyPhone")).value,
    health: txt(fd, "health") || "Nenhuma",
  });
  // endereço só existe na ficha de quem paga por si ou já tinha um
  const priv = await r.getPrivate(id);
  if (priv && fd.has("address")) await r.savePrivate({ ...priv, address: txt(fd, "address") });
  await r.addAudit({ actor, action: "aluno.dados_atualizados", detail: id });
  revalidatePath("/aluno", "layout");
  redirect(flash(back, "ok", "Dados atualizados."));
}

export async function requestPlanChange(fd: FormData) {
  const { id, to } = await target(fd);
  const r = repo();
  const planId = txt(fd, "planId");
  const plans = await r.listPlans();
  const student = await r.getStudent(id);
  const back = to("/aluno");
  if (!plans.some((p) => p.id === planId) || planId === student?.planId) redirect(flash(back, "erro", "Escolha um plano diferente do atual."));
  const pending = (await r.listPlanChanges(id)).some((x) => x.status === "PENDENTE");
  if (pending) redirect(flash(back, "erro", "Já existe um pedido de troca em análise."));
  await r.createPlanChange({ studentId: id, requestedPlanId: planId, reason: txt(fd, "reason") });
  redirect(flash(back, "ok", "Pedido enviado! A equipe vai avaliar e responder."));
}

export async function setImageConsent(fd: FormData) {
  const { id, actor, to } = await target(fd);
  const value = txt(fd, "consent") === "autorizo";
  await repo().updateStudent(id, { imageConsent: value });
  await repo().addAudit({ actor, action: "aluno.consentimento_imagem", detail: `${id}: ${value ? "autoriza" : "não autoriza"}` });
  redirect(flash(to("/aluno/privacidade"), "ok", value ? "Uso de imagem autorizado." : "Consentimento de imagem retirado."));
}

export async function createPrivacyRequest(fd: FormData) {
  const { id, to } = await target(fd);
  const kind = txt(fd, "kind") as PrivacyKind;
  if (!["ACESSO", "CORREÇÃO", "EXCLUSÃO"].includes(kind)) redirect(to("/aluno/privacidade"));
  await repo().createPrivacyRequest({ studentId: id, kind, message: txt(fd, "message") });
  redirect(flash(to("/aluno/privacidade"), "ok", "Pedido registrado. A equipe responderá o quanto antes."));
}
