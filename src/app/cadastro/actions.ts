"use server";

import { sendMail } from "@/lib/mail";
import type { RegistrationInput } from "@/lib/registration";
import { processRegistration } from "@/lib/registration";
import { loadBase } from "@/lib/services";
import { CHANNELS, type Channel } from "@/lib/types";
import { normalizePhone } from "@/lib/validators";

export interface RegState {
  ok?: boolean;
  duplicate?: boolean;
  errors?: string[];
  values?: Record<string, string>;
}

export async function submitRegistration(_prev: RegState, fd: FormData): Promise<RegState> {
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const values: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && k !== "website") values[k] = v;
  });

  // Isca anti-robô: campo invisível que humanos não preenchem.
  if (get("website")) return { ok: true };

  const { r, plans, today } = await loadBase();
  const channel = (CHANNELS as readonly string[]).includes(get("channel")) ? (get("channel") as Channel) : "OUTRO";
  const isMinor = get("isMinor") === "sim";
  const consent = get("imageConsent");

  const input: RegistrationInput = {
    name: get("name"), birthDate: get("birthDate"), cpf: get("cpf"), whatsapp: get("whatsapp"), email: get("email"), address: get("address"),
    instagram: get("instagram"), tiktok: get("tiktok"), channel,
    emergencyName: get("emergencyName"), emergencyPhone: get("emergencyPhone"), goal: get("goal") === "Outro" && get("goalOther") ? get("goalOther") : get("goal"),
    experience: get("experience"), health: get("health"), isMinor,
    guardianName: get("guardianName"), guardianCpf: get("guardianCpf"), guardianRelation: get("guardianRelation"), guardianPhone: get("guardianPhone"),
    planId: isMinor ? "KIDS" : get("planId"), notes: get("notes"),
    acceptTruth: fd.get("acceptTruth") === "on", acceptPrivacy: fd.get("acceptPrivacy") === "on",
    imageConsent: consent === "autorizo" ? true : consent === "nao" ? false : null,
  };
  if (input.planId && !plans.some((p) => p.id === input.planId)) return { errors: ["Plano inválido."], values };

  const students = await r.listStudents();
  const out = processRegistration(input, students, today, new Date().toISOString());

  if (out.status === "ERRO") {
    await r.logRegistration({ status: "ERRO", studentId: null, name: input.name, whatsapp: normalizePhone(input.whatsapp).value, note: out.errors.join(" ") });
    return { errors: out.errors, values };
  }
  if (out.status === "DUPLICADO") {
    await r.logRegistration({ status: "DUPLICADO", studentId: out.existingId, name: input.name, whatsapp: normalizePhone(input.whatsapp).value, note: out.note });
    return { ok: true, duplicate: true };
  }

  const created = await r.createStudent(out.student, out.priv);
  await r.logRegistration({ status: "OK", studentId: created.id, name: created.name, whatsapp: created.whatsapp, note: out.notes.join(" | ") });
  await sendMail(
    created.email,
    "Recebemos sua ficha — Arena Jungle",
    `<p>Olá, ${created.name.split(" ")[0]}!</p><p>Recebemos sua ficha de matrícula na Arena Jungle. Nossa equipe vai confirmar sua entrada em breve. Qualquer dúvida, é só chamar no WhatsApp.</p><p>Treino • Foco • Evolução</p>`,
  );
  return { ok: true };
}
