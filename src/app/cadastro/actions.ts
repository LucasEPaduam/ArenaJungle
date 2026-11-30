"use server";

import { sendMail } from "@/lib/mail";
import { MAX_DEPENDENTS, processRegistration, type DependentInput, type RegistrationInput } from "@/lib/registration";
import { firstName, listNames } from "@/lib/rules";
import { saveRegistration } from "@/lib/saveRegistration";
import { loadBase } from "@/lib/services";
import { CHANNELS, type Channel } from "@/lib/types";
import { escapeHtml, normalizePhone } from "@/lib/validators";

export interface RegState {
  ok?: boolean;
  duplicate?: boolean;
  errors?: string[];
  values?: Record<string, string>;
  /** conta os envios para o formulário ser remontado com os valores digitados */
  attempt?: number;
}

export async function submitRegistration(prev: RegState, fd: FormData): Promise<RegState> {
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const values: Record<string, string> = {};
  fd.forEach((v, k) => {
    if (typeof v === "string" && k !== "website") values[k] = v;
  });
  const attempt = (prev.attempt ?? 0) + 1;

  // Isca anti-robô: campo invisível que humanos não preenchem.
  if (get("website")) return { ok: true };

  const { r, plans, today } = await loadBase();
  const channel = (CHANNELS as readonly string[]).includes(get("channel")) ? (get("channel") as Channel) : "OUTRO";
  const trains = get("trains") === "eu";
  const consent = get("imageConsent");

  // blocos de dependente enviados: campo oculto "dep" com o número de cada um
  const withDependents = !trains || get("wantsDependents") === "sim";
  const depKeys = withDependents ? [...new Set(fd.getAll("dep").map(String))].slice(0, MAX_DEPENDENTS + 1) : [];
  const dependents: DependentInput[] = depKeys.map((k) => ({
    name: get(`dep${k}_name`), birthDate: get(`dep${k}_birthDate`), cpf: get(`dep${k}_cpf`), health: get(`dep${k}_health`),
    planId: get(`dep${k}_planId`), loyaltyAck: fd.get(`dep${k}_loyaltyAck`) === "on",
  }));

  const input: RegistrationInput = {
    name: get("name"), birthDate: get("birthDate"), cpf: get("cpf"), whatsapp: get("whatsapp"), email: get("email"), address: get("address"), channel,
    emergencyName: get("emergencyName"), emergencyPhone: get("emergencyPhone"),
    self: trains
      ? {
          goal: get("goal") === "Outro" && get("goalOther") ? get("goalOther") : get("goal"),
          experience: get("experience"), health: get("health"), planId: get("planId"), loyaltyAck: fd.get("loyaltyAck") === "on",
        }
      : null,
    dependents,
    notes: get("notes"),
    acceptTruth: fd.get("acceptTruth") === "on", acceptPrivacy: fd.get("acceptPrivacy") === "on",
    imageConsent: consent === "autorizo" ? true : consent === "nao" ? false : null,
  };

  const [students, payers] = await Promise.all([r.listStudents(), r.listPayers()]);
  const out = processRegistration(input, { students, payers, plans }, today, new Date().toISOString());
  const whatsapp = normalizePhone(input.whatsapp).value;

  if (out.status === "ERRO") {
    await r.logRegistration({ status: "ERRO", studentId: null, name: input.name, whatsapp, note: out.errors.join(" ") });
    return { errors: out.errors, values, attempt };
  }

  let created;
  try {
    created = await saveRegistration(r, out, whatsapp);
  } catch (e) {
    console.error("Falha ao gravar o cadastro:", e instanceof Error ? e.message : e);
    return { errors: ["Não foi possível salvar o cadastro agora. Tente novamente em instantes ou fale com a recepção."], values, attempt };
  }
  if (out.status === "DUPLICADO") return { ok: true, duplicate: true };

  const names = listNames(created.map((s) => firstName(s.name)));
  await sendMail(
    input.email.trim().toLowerCase(),
    "Arena Jungle: cadastro recebido",
    `<p>Olá, ${escapeHtml(firstName(input.name))}!</p><p>Recebemos o cadastro de ${escapeHtml(names)} na Arena Jungle. Nossa equipe vai falar com você pelo WhatsApp para finalizar a matrícula e combinar o primeiro treino.</p><p>Treino • Foco • Evolução</p>`,
  );
  return { ok: true };
}
