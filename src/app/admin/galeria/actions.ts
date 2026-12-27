"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/components/ui";
import { GALLERY } from "@/config/gallery";
import * as gallery from "@/lib/galleryService";
import { requireAdmin } from "@/lib/session";

const PAGE = "/admin/galeria";
const FAILED = "Não foi possível concluir agora. Confira se a migração 0008 foi aplicada e tente novamente.";
const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function attempt<T extends gallery.GalleryOutcome>(run: () => Promise<T>): Promise<T | gallery.GalleryOutcome> {
  try {
    return await run();
  } catch {
    return { ok: false, message: FAILED };
  }
}

async function finish(page: string, run: () => Promise<gallery.GalleryOutcome>): Promise<never> {
  const out = await attempt(run);
  revalidatePath(PAGE);
  redirect(flash(page, out.ok ? "ok" : "erro", out.message));
}

const albumPage = (fd: FormData) => `${PAGE}/${encodeURIComponent(txt(fd, "album"))}`;

export async function novoAlbum(fd: FormData) {
  const admin = await requireAdmin();
  const out = await attempt(() => gallery.createAlbum(txt(fd, "nome"), txt(fd, "data"), admin.email));
  revalidatePath(PAGE);
  const page = out.ok && "id" in out ? `${PAGE}/${out.id}` : PAGE;
  redirect(flash(page, out.ok ? "ok" : "erro", out.message));
}

export async function editarAlbum(fd: FormData) {
  const admin = await requireAdmin();
  await finish(albumPage(fd), () => gallery.editAlbum(txt(fd, "album"), txt(fd, "nome"), txt(fd, "data"), admin.email));
}

/** Uma foto por chamada. Devolve o resultado em vez de redirecionar: a tela conta o progresso. */
export async function enviarFoto(fd: FormData): Promise<gallery.GalleryOutcome> {
  const admin = await requireAdmin();
  const photo = fd.get("foto");
  const thumb = fd.get("miniatura");
  if (!(photo instanceof Blob) || !(thumb instanceof Blob)) return { ok: false, message: "Envio incompleto." };
  if (photo.size > GALLERY.maxFileBytes || thumb.size > GALLERY.maxFileBytes) return { ok: false, message: "A imagem passa de 1 MB." };
  return attempt(async () => gallery.addPhoto(txt(fd, "album"), new Uint8Array(await photo.arrayBuffer()), new Uint8Array(await thumb.arrayBuffer()), admin.email));
}

export async function usarComoCapa(fd: FormData) {
  const admin = await requireAdmin();
  await finish(albumPage(fd), () => gallery.setCover(txt(fd, "album"), txt(fd, "foto"), admin.email));
}

export async function excluirFoto(fd: FormData) {
  const admin = await requireAdmin();
  if (txt(fd, "confirmar") !== "1") redirect(albumPage(fd));
  await finish(albumPage(fd), () => gallery.removePhoto(txt(fd, "album"), txt(fd, "foto"), admin.email));
}

export async function publicar(fd: FormData) {
  const admin = await requireAdmin();
  await finish(albumPage(fd), () => gallery.publishAlbum(txt(fd, "album"), fd.get("autorizado") === "on", admin.email));
}

export async function ocultar(fd: FormData) {
  const admin = await requireAdmin();
  await finish(albumPage(fd), () => gallery.hideAlbum(txt(fd, "album"), admin.email));
}

export async function excluirAlbum(fd: FormData) {
  const admin = await requireAdmin();
  if (txt(fd, "confirmar") !== "1") redirect(albumPage(fd));
  await finish(PAGE, () => gallery.removeAlbum(txt(fd, "album"), admin.email));
}
