import Link from "next/link";
import { AlbumCovers } from "@/components/AlbumCovers";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { publicAlbums } from "@/lib/galleryService";

export const dynamic = "force-dynamic";
export const metadata = { title: "Galeria", alternates: { canonical: "/galeria" } };

export default async function Galeria() {
  const albums = await publicAlbums();
  return (
    <>
      <SiteHeader />
      <main className="wrap py-12">
        <Link href="/#galeria" className="text-sm font-semibold text-link underline">← Página inicial</Link>
        <h1 className="h-display mb-8 mt-3 text-5xl">Galeria</h1>
        {albums.length ? <AlbumCovers albums={albums} /> : <p className="card p-6 text-sm text-muted">Nenhum álbum por enquanto.</p>}
      </main>
      <SiteFooter />
    </>
  );
}
