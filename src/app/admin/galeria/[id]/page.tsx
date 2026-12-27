import Link from "next/link";
import { notFound } from "next/navigation";
import { CloseDetailsButton } from "@/components/CloseDetailsButton";
import { Flash, PageTitle } from "@/components/ui";
import { CONSENT_TEXT, GALLERY } from "@/config/gallery";
import { formatBR } from "@/lib/dates";
import { coverOf, photoCount } from "@/lib/gallery";
import { adminAlbum } from "@/lib/galleryService";
import { requireAdmin } from "@/lib/session";
import { editarAlbum, excluirAlbum, excluirFoto, ocultar, publicar, usarComoCapa } from "../actions";
import { PhotoUpload } from "./PhotoUpload";

export const metadata = { title: "Álbum" };

export default async function AdminAlbum({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const found = await adminAlbum(id);
  if (!found) notFound();
  const { album, photos } = found;
  const cover = coverOf(album, photos);
  const hidden = (photoId?: string) => (
    <>
      <input type="hidden" name="album" value={album.id} />
      {photoId && <input type="hidden" name="foto" value={photoId} />}
    </>
  );

  return (
    <>
      <PageTitle title={album.name} sub={`${formatBR(album.date)} · ${photoCount(photos.length)} · ${album.published ? "Publicado" : "Rascunho"}`}
        actions={<Link href="/admin/galeria" className="btn btn-ghost btn-sm max-md:min-h-11">Voltar aos álbuns</Link>} />
      <Flash ok={sp.ok} erro={sp.erro} />

      <form key={`${album.name}|${album.date}`} action={editarAlbum} className="card mb-4 grid gap-2 p-4 sm:grid-cols-[1fr_auto_auto] sm:items-start">
        {hidden()}
        <div>
          <label className="label" htmlFor="nome">Nome do álbum</label>
          <input id="nome" name="nome" className="input" required maxLength={GALLERY.nameMax} defaultValue={album.name} />
          <p className="hint">Até {GALLERY.nameMax} caracteres</p>
        </div>
        <div>
          <label className="label" htmlFor="data">Data do evento</label>
          <input id="data" name="data" type="date" className="input" required defaultValue={album.date} />
        </div>
        <button className="btn btn-olive max-md:min-h-11 sm:mt-5">Salvar</button>
      </form>

      <PhotoUpload albumId={album.id} free={GALLERY.maxPhotosPerAlbum - photos.length} />

      {photos.length === 0 ? (
        <p className="card p-6 text-sm text-muted">Nenhuma foto ainda.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="card space-y-2 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumbUrl} alt={`Foto ${i + 1}`} width={500} height={500} loading="lazy" decoding="async" className="aspect-square w-full rounded-md object-cover" />
              {p.id === cover?.id ? (
                <p className="badge b-ok">Capa</p>
              ) : (
                <form action={usarComoCapa}>
                  {hidden(p.id)}
                  <button className="btn btn-ghost btn-sm w-full max-md:min-h-11">Usar como capa</button>
                </form>
              )}
              <details>
                <summary className="btn btn-ghost btn-sm w-full max-md:min-h-11 cursor-pointer list-none">Excluir</summary>
                <form action={excluirFoto} className="b-soon mt-2 rounded-md p-2 text-xs">
                  {hidden(p.id)}<input type="hidden" name="confirmar" value="1" />
                  <p>Excluir a foto {i + 1}?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className="btn btn-danger btn-sm max-md:min-h-11">Sim, excluir</button>
                    <CloseDetailsButton>Cancelar</CloseDetailsButton>
                  </div>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}

      {album.published ? (
        <form action={ocultar} className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-4">
          {hidden()}
          <Link href={`/galeria/${album.id}`} className="text-sm font-semibold text-link underline">Ver no site</Link>
          <button className="btn btn-ghost max-md:min-h-11">Ocultar do site</button>
        </form>
      ) : (
        <form action={publicar} className="card mt-6 space-y-3 p-4">
          {hidden()}
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="autorizado" required className="mt-1 size-4 shrink-0" />
            <span>{CONSENT_TEXT}</span>
          </label>
          <button className="btn btn-olive max-md:min-h-11">Publicar</button>
        </form>
      )}

      <details className="mt-6">
        <summary className="btn btn-ghost btn-sm max-md:min-h-11 cursor-pointer list-none">Excluir álbum</summary>
        <form action={excluirAlbum} className="b-soon mt-2 max-w-sm rounded-md p-3 text-xs">
          {hidden()}<input type="hidden" name="confirmar" value="1" />
          <p className="break-words">Excluir <strong>{album.name}</strong> e {photoCount(photos.length)}? Não dá para desfazer.</p>
          <div className="mt-2 flex flex-wrap gap-3">
            <button className="btn btn-danger btn-sm max-md:min-h-11">Sim, excluir</button>
            <CloseDetailsButton>Cancelar</CloseDetailsButton>
          </div>
        </form>
      </details>
    </>
  );
}
