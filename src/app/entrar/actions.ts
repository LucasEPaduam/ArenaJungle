"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_COOKIE, demoAllowed, supabaseAuthClient } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/repo";

export async function demoLogin(formData: FormData) {
  if (isSupabaseConfigured() || !demoAllowed()) redirect("/entrar");
  const who = String(formData.get("who") ?? "");
  const value = who === "admin" ? "admin" : who.startsWith("payer:") ? who : who ? `student:${who}` : "";
  if (!value) redirect("/entrar");
  (await cookies()).set(DEMO_COOKIE, value, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
  redirect("/painel");
}

export async function sendMagicLink(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) redirect("/entrar?erro=" + encodeURIComponent("Informe um e-mail válido."));
  const supa = await supabaseAuthClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supa.auth.signInWithOtp({ email, options: { emailRedirectTo: `${site}/auth/callback` } });
  if (error) redirect("/entrar?erro=" + encodeURIComponent("Não foi possível enviar o link agora. Tente novamente em instantes."));
  redirect("/entrar?enviado=1");
}

export async function logout() {
  if (isSupabaseConfigured()) {
    const supa = await supabaseAuthClient();
    await supa.auth.signOut();
  }
  (await cookies()).delete(DEMO_COOKIE);
  redirect("/");
}
