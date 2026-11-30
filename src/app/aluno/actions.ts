"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { repo } from "@/lib/repo";
import { requireStudent } from "@/lib/session";
import type { PrivacyKind } from "@/lib/types";
import { cleanEmail, cleanName, cleanSocial, normalizePhone } from "@/lib/validators";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function updateMyData(fd: FormData) {
  const me = await requireStudent();
  const r = repo();
  const email = cleanEmail(txt(fd, "email"));
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect(flash("/aluno/dados", "erro", "E-mail inválido."));
  const phone = normalizePhone(txt(fd, "whatsapp"));
  if (!phone.complete) redirect(flash("/aluno/dados", "erro", "WhatsApp incompleto: use DDD + número."));
  await r.updateStudent(me.studentId, {
    whatsapp: phone.value, email,
    instagram: cleanSocial(txt(fd, "instagram")), tiktok: cleanSocial(txt(fd, "tiktok")),
    emergencyName: cleanName(txt(fd, "emergencyName")), emergencyPhone: normalizePhone(txt(fd, "emergencyPhone")).value,
    health: txt(fd, "health") || "Nenhuma",
  });
  const priv = await r.getPrivate(me.studentId);
  if (priv) await r.savePrivate({ ...priv, address: txt(fd, "address") });
  await r.addAudit({ actor: `aluno:${me.studentId}`, action: "aluno.dados_atualizados", detail: me.studentId });
  revalidatePath("/aluno", "layout");
  redirect(flash("/aluno/dados", "ok", "Dados atualizados."));
}

export async function requestPlanChange(fd: FormData) {
  const me = await requireStudent();
  const r = repo();
  const planId = txt(fd, "planId");
  const plans = await r.listPlans();
  const student = await r.getStudent(me.studentId);
  if (!plans.some((p) => p.id === planId) || planId === student?.planId) redirect(flash("/aluno", "erro", "Escolha um plano diferente do atual."));
  const pending = (await r.listPlanChanges(me.studentId)).some((x) => x.status === "PENDENTE");
  if (pending) redirect(flash("/aluno", "erro", "Você já tem um pedido de troca em análise."));
  await r.createPlanChange({ studentId: me.studentId, requestedPlanId: planId, reason: txt(fd, "reason") });
  redirect(flash("/aluno", "ok", "Pedido enviado! A equipe vai avaliar e responder."));
}

export async function setImageConsent(fd: FormData) {
  const me = await requireStudent();
  const value = txt(fd, "consent") === "autorizo";
  await repo().updateStudent(me.studentId, { imageConsent: value });
  await repo().addAudit({ actor: `aluno:${me.studentId}`, action: "aluno.consentimento_imagem", detail: `${me.studentId}: ${value ? "autoriza" : "não autoriza"}` });
  redirect(flash("/aluno/privacidade", "ok", value ? "Uso de imagem autorizado." : "Consentimento de imagem retirado."));
}

export async function createPrivacyRequest(fd: FormData) {
  const me = await requireStudent();
  const kind = txt(fd, "kind") as PrivacyKind;
  if (!["ACESSO", "CORREÇÃO", "EXCLUSÃO"].includes(kind)) redirect("/aluno/privacidade");
  await repo().createPrivacyRequest({ studentId: me.studentId, kind, message: txt(fd, "message") });
  redirect(flash("/aluno/privacidade", "ok", "Pedido registrado. A equipe responderá o quanto antes."));
}
