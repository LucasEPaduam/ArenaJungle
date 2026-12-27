/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { formatBR } from "@/lib/dates";
import { photoCount } from "@/lib/gallery";
import type { AlbumCard } from "@/lib/galleryService";

/** Capas dos álbuns: foto dentro da moldura pronta (public/moldura), com nome e data na placa de ferro. */
export function AlbumCovers({ albums }: { albums: AlbumCard[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {albums.map(({ album, cover, count }) => (
        <li key={album.id}>
          <Link href={`/galeria/${album.id}`} className="moldura">
            <img src={cover!.url} alt="" width={544} height={626} loading="lazy" decoding="async" className="moldura-foto" />
            <img src="/moldura/moldura.webp" alt="" aria-hidden="true" width={680} height={963} loading="lazy" decoding="async" className="moldura-arte" />
            <span className="moldura-texto">
              <span className="moldura-nome">{album.name}</span>
              <span className="moldura-info">{formatBR(album.date)} · {photoCount(count)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
