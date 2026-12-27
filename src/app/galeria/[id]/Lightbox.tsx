"use client";

import { useRef, useState } from "react";
import { stepIndex } from "@/lib/gallery";

/** Grade de miniaturas; tocar amplia, com fechar, anterior e próxima (também pelas setas e Esc do teclado). */
export function Lightbox({ name, photos }: { name: string; photos: { id: string; url: string; thumbUrl: string }[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number | null>(null);
  const step = (by: number) => setOpen((i) => (i === null ? null : stepIndex(i, by, photos.length)));
  const show = (i: number) => {
    setOpen(i);
    dialog.current?.showModal();
  };
  const button = "btn btn-sm min-h-11 min-w-11 border border-white/30 text-white";

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p, i) => (
          <li key={p.id}>
            <button type="button" onClick={() => show(i)} aria-label={`Ampliar foto ${i + 1}`} className="block w-full cursor-zoom-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumbUrl} alt={`${name}, foto ${i + 1}`} width={500} height={500} loading="lazy" decoding="async" className="aspect-square w-full rounded-md object-cover" />
            </button>
          </li>
        ))}
      </ul>

      <dialog ref={dialog} onClose={() => setOpen(null)} aria-label={`Fotos de ${name}`}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }}
        className="m-0 h-dvh max-h-none w-full max-w-full bg-black/95 p-0 text-white backdrop:bg-black">
        {open !== null && (
          <div className="flex h-full flex-col gap-3 p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm">{open + 1} de {photos.length}</span>
              <button type="button" onClick={() => dialog.current?.close()} className={button}>Fechar</button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photos[open].url} alt={`${name}, foto ${open + 1}`} decoding="async" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="flex justify-center gap-4">
              <button type="button" onClick={() => step(-1)} aria-label="Foto anterior" className={button}>← Anterior</button>
              <button type="button" onClick={() => step(1)} aria-label="Próxima foto" className={button}>Próxima →</button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
