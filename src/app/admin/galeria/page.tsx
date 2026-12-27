import Link from "next/link";
import { Flash, PageTitle } from "@/components/ui";
import { GALLERY } from "@/config/gallery";
import { bookingClock } from "@/lib/bookingService";
import { formatBR } from "@/lib/dates";
import { photoCount } from "@/lib/gallery";
import { adminAlbums } from "@/lib/galleryService";
import { repo } from "@/lib/repo";
import { requireAdmin } from "@/lib/session";
import { novoAlbum } from "./actions";

export const metadata = { title: "Galeria" };

export default async function AdminGaleria({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const title = <PageTitle title="Galeria" sub="Álbuns de fotos do site." />;

  if (!(await repo().galleryAvailable()))
    return (
      <>
        {title}
        <p role="status" className="card p-6 text-sm">
          A galeria está indisponível: a migração <code>0008_galeria.sql</code> ainda não foi aplicada no Supabase (ou o banco não respondeu). As demais telas continuam funcionando.
        </p>
      </>
    );

  const albums = await adminAlbums();
  return (
    <>
      {title}
      <Flash ok={sp.ok} erro={sp.erro} />
      <form action={novoAlbum} className="card mb-4 grid gap-2 p-4 sm:grid-cols-[1fr_auto_auto] sm:items-start">
        <div>
          <label className="label" htmlFor="nome">Nome do álbum</label>
          <input id="nome" name="nome" className="input" required maxLength={GALLERY.nameMax} />
          <p className="hint">Até {GALLERY.nameMax} caracteres</p>
        </div>
        <div>
          <label className="label" htmlFor="data">Data do evento</label>
          <input id="data" name="data" type="date" className="input" required defaultValue={bookingClock().date} />
        </div>
        <button className="btn btn-olive max-md:min-h-11 sm:mt-5">Novo álbum</button>
      </form>

      {albums.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Nenhum álbum ainda.</p>
      ) : (
        <ul className="card divide-y divide-line">
          {albums.map(({ album, cover, count }) => (
            <li key={album.id}>
              <Link href={`/admin/galeria/${album.id}`} className="flex items-center gap-3 p-3">
                {cover
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={cover.thumbUrl} alt="" width={64} height={64} loading="lazy" decoding="async" className="size-16 shrink-0 rounded-md object-cover" />
                  : <span aria-hidden className="photo-ph size-16 shrink-0 rounded-md" />}
                <span className="min-w-0 flex-1 break-words">
                  <span className="block text-sm font-semibold">{album.name}</span>
                  <span className="block text-xs text-muted">{formatBR(album.date)} · {photoCount(count)}</span>
                </span>
                <span className={`badge ${album.published ? "b-ok" : "b-pre"}`}>{album.published ? "Publicado" : "Rascunho"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
