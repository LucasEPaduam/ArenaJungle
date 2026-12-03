/**
 * Marca de "recuperação de senha em andamento": cookie assinado que só é criado depois de o link do
 * e-mail ser validado. Sem ela, uma sessão comum (já logada) não pode trocar a senha pela tela.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const RECOVERY_COOKIE = "aj_recovery";
export const RECOVERY_SECONDS = 15 * 60;

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(`recovery:${payload}`).digest("base64url");

export function createRecoveryMark(userId: string, secret: string, now = Date.now()): string {
  const expires = String(now + RECOVERY_SECONDS * 1000);
  return `${expires}.${sign(`${userId}.${expires}`, secret)}`;
}

export function validRecoveryMark(mark: string | undefined, userId: string, secret: string, now = Date.now()): boolean {
  const [expires, signature, extra] = (mark ?? "").split(".");
  if (!secret || !userId || !signature || extra !== undefined || !(Number(expires) > now)) return false;
  const expected = Buffer.from(sign(`${userId}.${expires}`, secret));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
