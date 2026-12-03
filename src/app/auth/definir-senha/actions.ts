"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isRateLimited, passwordProblem, RATE_LIMIT_ERROR, SAVE_ERRORS, saveErrorKey } from "@/lib/auth";
import { createRecoveryMark, RECOVERY_COOKIE, RECOVERY_SECONDS, validRecoveryMark } from "@/lib/recoveryMark";
import { isSupabaseConfigured } from "@/lib/repo";
import { supabaseAuthClient } from "@/lib/session";

export type NewPasswordState = { error?: string };

const PAGE = "/auth/definir-senha";

export async function savePassword(_prev: NewPasswordState, formData: FormData): Promise<NewPasswordState> {
  if (!isSupabaseConfigured()) redirect("/entrar");
  const tokenHash = String(formData.get("token_hash") ?? "");
  const password = String(formData.get("password") ?? "");
  // valida ANTES de gastar o link
  const problem = passwordProblem(password, String(formData.get("confirmation") ?? ""));
  if (problem) return { error: problem };

  const supa = await supabaseAuthClient();
  const jar = await cookies();
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY!;

  if (tokenHash) {
    const { data, error } = await supa.auth.verifyOtp({ type: "recovery", token_hash: tokenHash });
    if (error && isRateLimited(error)) return { error: RATE_LIMIT_ERROR };
    // falha de rede ou do servidor: o link continua valendo
    if (error && !(error.status && error.status < 500)) return { error: SAVE_ERRORS.falha };
    if (error || !data.user) redirect(`${PAGE}?invalido=1`);
    jar.set(RECOVERY_COOKIE, createRecoveryMark(data.user.id, secret), {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth", maxAge: RECOVERY_SECONDS,
    });
  } else {
    const { data } = await supa.auth.getUser();
    if (!data.user || !validRecoveryMark(jar.get(RECOVERY_COOKIE)?.value, data.user.id, secret)) redirect(`${PAGE}?invalido=1`);
  }

  const { error } = await supa.auth.updateUser({ password });
  if (error) {
    // o link já foi usado: volta SEM ele, e a marca de recuperação permite tentar de novo
    if (tokenHash) redirect(`${PAGE}?motivo=${saveErrorKey(error)}`);
    return { error: SAVE_ERRORS[saveErrorKey(error)] };
  }
  jar.set(RECOVERY_COOKIE, "", { path: "/auth", maxAge: 0 });
  redirect("/painel");
}
