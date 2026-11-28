import "server-only";

/** E-mail transacional via Resend (opcional). Sem RESEND_API_KEY, apenas registra no log do servidor. */
export async function sendMail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[mail:simulado] para=${to} assunto="${subject}"`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM ?? "Arena Jungle <onboarding@resend.dev>", to, subject, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
