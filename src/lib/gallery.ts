/** Regras da GALERIA. Funções puras (sem banco e sem I/O), usadas no servidor e no navegador. */
import { GALLERY } from "../config/gallery";
import { isValidISO } from "./dates";
import type { Album, Photo } from "./types";

export function albumProblem(name: string, date: string): string | null {
  if (!name.trim()) return "Informe o nome do álbum.";
  if (name.trim().length > GALLERY.nameMax) return `O nome pode ter até ${GALLERY.nameMax} caracteres.`;
  if (!isValidISO(date)) return "Informe uma data válida.";
  return null;
}

/** Tipo pelo conteúdo do arquivo, não pelo nome: só JPEG e WebP. */
export function imageType(bytes: Uint8Array): "image/jpeg" | "image/webp" | null {
  const ascii = (from: number, text: string) => [...text].every((c, i) => bytes[from + i] === c.charCodeAt(0));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(0, "RIFF") && ascii(8, "WEBP")) return "image/webp";
  return null;
}

export function fileProblem(bytes: Uint8Array): string | null {
  if (!imageType(bytes)) return "Só são aceitas imagens JPEG ou WebP.";
  if (bytes.length > GALLERY.maxFileBytes) return "A imagem passa de 1 MB.";
  return null;
}

export const canAddPhoto = (count: number) => count < GALLERY.maxPhotosPerAlbum;

/** Só publica com a autorização marcada e pelo menos uma foto. */
export function publishProblem(consent: boolean, photos: number): string | null {
  if (!consent) return "Marque que as pessoas nas fotos autorizaram a publicação.";
  if (!photos) return "Adicione ao menos uma foto antes de publicar.";
  return null;
}

/** A foto escolhida; sem escolha (ou se ela foi excluída), a primeira. `photos` já vem na ordem de envio. */
export const coverOf = (album: Pick<Album, "coverId">, photos: Photo[]): Photo | null =>
  photos.find((p) => p.id === album.coverId) ?? photos[0] ?? null;

/** Do mais recente para o mais antigo, pela data do álbum (no mesmo dia, o criado por último primeiro). */
export const newestFirst = (albums: Album[]) =>
  [...albums].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

export const photoCount = (n: number) => (n === 1 ? "1 foto" : `${n} fotos`);

/** Medidas para caber no lado maior `max`, sem ampliar. */
export function fitSize(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Anterior/próxima na visualização ampliada: dá a volta nas pontas. */
export const stepIndex = (index: number, step: number, total: number) => (index + step + total) % total;
