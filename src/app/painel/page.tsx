import { redirect } from "next/navigation";
import { destinationFor } from "@/lib/auth";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** Encaminha cada perfil para a sua área. */
export default async function Painel() {
  redirect(destinationFor(await getSession()));
}
