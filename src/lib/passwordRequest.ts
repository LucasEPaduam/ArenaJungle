import "server-only";
import { createClient } from "@supabase/supabase-js";
import { alreadyExists, identify, passwordRedirectTo, processPasswordRequest } from "./auth";
import { repo } from "./repo";
import { adminEmails } from "./session";

const stateless = { auth: { persistSession: false, autoRefreshToken: false } };

/** Roda depois da resposta: nada aqui muda o que a pessoa vê. Os logs levam só códigos, nunca e-mail. */
export async function sendPasswordEmail(email: string): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  try {
    await processPasswordRequest(email, {
      hasAccess: async (e) => (await identify(e, adminEmails(), repo())) !== null,
      ensureUser: async (e) => {
        // chave service_role: este módulo é só do servidor
        const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, stateless);
        const { error } = await admin.auth.admin.createUser({ email: e, email_confirm: true });
        if (error && !alreadyExists(error)) console.error(`[senha] criar usuário: ${error.status} ${error.code ?? ""}`);
      },
      sendRecovery: async (e) => {
        // cliente sem cookies (fluxo implícito): o link do e-mail funciona em qualquer aparelho
        const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, stateless);
        const { error } = await anon.auth.resetPasswordForEmail(e, { redirectTo: passwordRedirectTo(process.env.NEXT_PUBLIC_SITE_URL) });
        if (error) console.error(`[senha] enviar e-mail: ${error.status} ${error.code ?? ""}`);
      },
    });
  } catch (e) {
    console.error(`[senha] falha no pedido: ${e instanceof Error ? e.name : "erro"}`);
  }
}
