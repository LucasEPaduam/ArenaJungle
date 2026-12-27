/** Álbuns de exemplo do MODO DEMO. As imagens são desenhos gerados aqui (SVG): nenhum arquivo e nenhuma pessoa. */
import type { Album, Photo } from "../types";

const TONES = [["#4c5a3a", "#d9c7a2"], ["#10261a", "#f5b500"], ["#6b7d52", "#10261a"], ["#6e592f", "#d9c7a2"], ["#2f4a3a", "#b59a5b"]];

function picture(label: string, tone: number, width: number, height: number): string {
  const [from, to] = TONES[tone % TONES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 400 300">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`
    + `<rect width="400" height="300" fill="url(#g)"/><circle cx="${90 + (tone % 4) * 70}" cy="96" r="44" fill="#fff" opacity="0.18"/>`
    + `<path d="M0 300 130 150l80 90 60-60 130 120Z" fill="#000" opacity="0.28"/>`
    + `<text x="200" y="168" fill="#fff" font-family="sans-serif" font-size="44" font-weight="700" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** [nome, data, publicado, quantidade de fotos] */
const ALBUMS: [string, string, boolean, number][] = [
  ["Ensaio de Dezembro", "2026-12-19", false, 3], // rascunho: não pode aparecer no site
  ["Confraternização", "2026-12-12", true, 8],
  ["Jungle Aulão de Outubro", "2026-10-17", true, 6],
  ["Desafio de Agosto", "2026-08-15", true, 5],
  ["Festa Junina", "2026-06-20", true, 4],
  ["Turma Kids", "2026-04-11", true, 3],
];

export function demoGallery(uid: () => string): { albums: Album[]; photos: Photo[] } {
  const albums: Album[] = [];
  const photos: Photo[] = [];
  ALBUMS.forEach(([name, date, published, total], a) => {
    const id = uid();
    albums.push({ id, name, date, published, coverId: null, createdAt: `${date}T12:00:00.000Z` });
    for (let i = 0; i < total; i++) {
      // alterna fotos deitadas e em pé
      const [w, h] = i % 3 === 2 ? [900, 1200] : [1200, 900];
      photos.push({
        id: uid(), albumId: id, createdAt: `${date}T12:00:${String(i).padStart(2, "0")}.000Z`,
        url: picture(`Foto ${i + 1}`, a + i, w, h), thumbUrl: picture(`Foto ${i + 1}`, a + i, 500, 500),
      });
    }
  });
  return { albums, photos };
}
