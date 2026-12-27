import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { formatBR } from "@/lib/dates";
import { publicAlbum } from "@/lib/galleryService";
import { Lightbox } from "./Lightbox";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const found = await publicAlbum((await params).id);
  return found ? { title: found.album.name, alternates: { canonical: `/galeria/${found.album.id}` } } : { title: "Galeria" };
}

export default async function Album({ params }: { params: Promise<{ id: string }> }) {
  const found = await publicAlbum((await params).id);
  if (!found) notFound();
  const { album, photos } = found;
  return (
    <>
      <SiteHeader />
      <main className="wrap py-12">
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-link underline">
          <Link href="/#galeria">← Página inicial</Link>
          <Link href="/galeria">Todos os álbuns</Link>
        </nav>
        <h1 className="h-display mt-3 break-words text-4xl sm:text-5xl">{album.name}</h1>
        <p className="mb-8 mt-1 text-sm text-muted">{formatBR(album.date)}</p>
        <Lightbox name={album.name} photos={photos.map((p) => ({ id: p.id, url: p.url, thumbUrl: p.thumbUrl }))} />
      </main>
      <SiteFooter />
    </>
  );
}
