import "server-only";
import { albumProblem, canAddPhoto, coverOf, fileProblem, imageType, publishProblem } from "./gallery";
import { GALLERY } from "../config/gallery";
import { repo } from "./repo";
import type { Album, Photo } from "./types";

/** Casos de uso da galeria (só servidor). Quem chama as funções de escrita já validou que é admin. Auditoria só com ids. */

export type GalleryOutcome = { ok: boolean; message: string };

export interface AlbumCard {
  album: Album;
  cover: Photo | null;
  count: number;
}

async function cards(albums: Album[]): Promise<AlbumCard[]> {
  const photos = await repo().listPhotos(albums.map((a) => a.id));
  return albums.map((album) => {
    const own = photos.filter((p) => p.albumId === album.id);
    return { album, cover: coverOf(album, own), count: own.length };
  });
}

/** O que o site mostra: só publicados e com foto. Qualquer falha (ex.: migração não aplicada) esconde a galeria, sem quebrar a página. */
export async function publicAlbums(): Promise<AlbumCard[]> {
  try {
    return (await cards(await repo().listAlbums({ publishedOnly: true }))).filter((c) => c.count > 0);
  } catch {
    return [];
  }
}

/** Álbum público com as fotos; rascunho ou id inexistente = null. */
export async function publicAlbum(id: string): Promise<{ album: Album; photos: Photo[] } | null> {
  try {
    const album = (await repo().listAlbums({ publishedOnly: true })).find((a) => a.id === id);
    if (!album) return null;
    const photos = await repo().listPhotos([id]);
    return photos.length ? { album, photos } : null;
  } catch {
    return null;
  }
}

export const adminAlbums = async () => cards(await repo().listAlbums());

export async function adminAlbum(id: string): Promise<{ album: Album; photos: Photo[] } | null> {
  const album = (await repo().listAlbums()).find((a) => a.id === id);
  return album ? { album, photos: await repo().listPhotos([id]) } : null;
}

const audit = (actor: string, action: string, detail: string) => repo().addAudit({ actor, action, detail });
const NOT_FOUND = { ok: false, message: "Álbum não encontrado." };

export async function createAlbum(name: string, date: string, actor: string): Promise<GalleryOutcome & { id?: string }> {
  const problem = albumProblem(name, date);
  if (problem) return { ok: false, message: problem };
  const album = await repo().createAlbum({ name: name.trim(), date });
  await audit(actor, "album.criado", album.id);
  return { ok: true, message: "Álbum criado. Agora adicione as fotos.", id: album.id };
}

export async function editAlbum(id: string, name: string, date: string, actor: string): Promise<GalleryOutcome> {
  const problem = albumProblem(name, date);
  if (problem) return { ok: false, message: problem };
  if (!(await adminAlbum(id))) return NOT_FOUND;
  await repo().updateAlbum(id, { name: name.trim(), date });
  await audit(actor, "album.editado", id);
  return { ok: true, message: "Álbum atualizado." };
}

export async function addPhoto(albumId: string, photo: Uint8Array, thumb: Uint8Array, actor: string): Promise<GalleryOutcome> {
  const problem = fileProblem(photo) ?? fileProblem(thumb);
  if (problem) return { ok: false, message: problem };
  const found = await adminAlbum(albumId);
  if (!found) return NOT_FOUND;
  if (!canAddPhoto(found.photos.length)) return { ok: false, message: `O álbum já tem ${GALLERY.maxPhotosPerAlbum} fotos, que é o máximo.` };
  const saved = await repo().addPhoto(albumId, { photo, thumb, photoType: imageType(photo)!, thumbType: imageType(thumb)! });
  await audit(actor, "foto.adicionada", saved.id);
  return { ok: true, message: "Foto adicionada." };
}

export async function setCover(albumId: string, photoId: string, actor: string): Promise<GalleryOutcome> {
  if (!(await adminAlbum(albumId))?.photos.some((p) => p.id === photoId)) return { ok: false, message: "Foto não encontrada." };
  await repo().updateAlbum(albumId, { coverId: photoId });
  await audit(actor, "album.capa", albumId);
  return { ok: true, message: "Capa atualizada." };
}

export async function removePhoto(albumId: string, photoId: string, actor: string): Promise<GalleryOutcome> {
  if (!(await adminAlbum(albumId))?.photos.some((p) => p.id === photoId)) return { ok: false, message: "Foto não encontrada." };
  await repo().deletePhoto(photoId);
  await audit(actor, "foto.excluida", photoId);
  return { ok: true, message: "Foto excluída." };
}

export async function publishAlbum(id: string, consent: boolean, actor: string): Promise<GalleryOutcome> {
  const found = await adminAlbum(id);
  if (!found) return NOT_FOUND;
  const problem = publishProblem(consent, found.photos.length);
  if (problem) return { ok: false, message: problem };
  await repo().updateAlbum(id, { published: true });
  await audit(actor, "album.publicado", id);
  return { ok: true, message: "Álbum publicado: já aparece no site." };
}

export async function hideAlbum(id: string, actor: string): Promise<GalleryOutcome> {
  if (!(await adminAlbum(id))) return NOT_FOUND;
  await repo().updateAlbum(id, { published: false });
  await audit(actor, "album.ocultado", id);
  return { ok: true, message: "Álbum oculto: saiu do site." };
}

export async function removeAlbum(id: string, actor: string): Promise<GalleryOutcome> {
  if (!(await adminAlbum(id))) return NOT_FOUND;
  await repo().deleteAlbum(id);
  await audit(actor, "album.excluido", id);
  return { ok: true, message: "Álbum e fotos excluídos." };
}
