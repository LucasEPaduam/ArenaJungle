"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { isEmail, LOGIN_ERROR, loginErrorMessage, normalizeEmail } from "@/lib/auth";
import { sendPasswordEmail } from "@/lib/passwordRequest";
import { DEMO_COOKIE, demoAllowed, supabaseAuthClient } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/repo";

export async function demoLogin(formData: FormData) {
  if (isSupabaseConfigured() || !demoAllowed()) redirect("/entrar");
  const who = String(formData.get("who") ?? "");
  const value = who === "admin" ? "admin" : who.startsWith("payer:") || who.startsWith("coach:") ? who : who ? `student:${who}` : "";
  if (!value) redirect("/entrar");
  (await cookies()).set(DEMO_COOKIE, value, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
  redirect("/painel");
}

export type LoginState = { error?: string; email?: string };

export async function passwordLogin(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) redirect("/entrar");
  const email = normalizeEmail(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  if (!isEmail(email) || !password) return { error: LOGIN_ERROR, email };
  const supa = await supabaseAuthClient();
  const { error } = await supa.auth.signInWithPassword({ email, password });
  if (error) return { error: loginErrorMessage(error), email };
  redirect("/painel");
}

export type PasswordRequestState = { error?: string; sent?: boolean };

/** Primeiro acesso e "esqueci minha senha". A resposta é a mesma, exista ou não o cadastro. */
export async function requestPassword(_prev: PasswordRequestState, formData: FormData): Promise<PasswordRequestState> {
  if (!isSupabaseConfigured()) redirect("/entrar");
  const email = normalizeEmail(formData.get("email"));
  if (!isEmail(email)) return { error: "Informe um e-mail válido." };
  // depois da resposta: o tempo de tela também não revela se o e-mail tem cadastro
  after(() => sendPasswordEmail(email));
  return { sent: true };
}

export async function logout() {
  if (isSupabaseConfigured()) {
    const supa = await supabaseAuthClient();
    await supa.auth.signOut();
  }
  (await cookies()).delete(DEMO_COOKIE);
  redirect("/");
}
