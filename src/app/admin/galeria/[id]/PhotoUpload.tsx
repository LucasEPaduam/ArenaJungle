"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { GALLERY } from "@/config/gallery";
import { fitSize } from "@/lib/gallery";
import { enviarFoto } from "../actions";

/**
 * Recria a imagem pela canvas, já na orientação certa e dentro do limite de tamanho.
 * O arquivo novo não leva GPS nem outros metadados do original.
 */
async function redraw(source: ImageBitmap, max: number, targetBytes: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  let side = max;
  for (;;) {
    const { width, height } = fitSize(source.width, source.height, side);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff"; // fundo de imagem com transparência (JPEG não tem)
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    for (const quality of [0.85, 0.75, 0.65, 0.55]) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (!blob) throw new Error("sem imagem");
      if (blob.size <= targetBytes) return blob;
    }
    side = Math.round(side * 0.85);
  }
}

export function PhotoUpload({ albumId, free }: { albumId: string; free: number }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<{ sent: number; failures: string[] } | null>(null);

  async function send(files: File[]) {
    const failures: string[] = [];
    let sent = 0;
    setResult(null);
    for (const [i, file] of files.entries()) {
      setProgress(`Enviando ${i + 1} de ${files.length}…`);
      try {
        // "from-image": respeita a orientação gravada pela câmera
        const source = await createImageBitmap(file, { imageOrientation: "from-image" });
        const body = new FormData();
        body.set("album", albumId);
        body.set("foto", await redraw(source, GALLERY.photoPx, GALLERY.photoTargetBytes), "foto.jpg");
        body.set("miniatura", await redraw(source, GALLERY.thumbPx, GALLERY.thumbTargetBytes), "miniatura.jpg");
        source.close();
        const out = await enviarFoto(body);
        if (out.ok) sent++;
        else failures.push(`${file.name}: ${out.message}`);
      } catch {
        failures.push(`${file.name}: não foi possível ler ou enviar esta imagem.`);
      }
    }
    setProgress(null);
    setResult({ sent, failures });
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="card mb-4 p-4">
      <label className="label" htmlFor="fotos">Adicionar fotos</label>
      <input ref={input} id="fotos" type="file" accept="image/*" multiple className="input" disabled={progress !== null || free <= 0}
        onChange={(e) => { const files = [...(e.target.files ?? [])]; if (files.length) void send(files); }} />
      <p className="hint mt-1">
        {free > 0 ? `Cabem mais ${free}. Máximo de ${GALLERY.maxPhotosPerAlbum} por álbum.` : `O álbum está cheio (${GALLERY.maxPhotosPerAlbum} fotos).`}
      </p>
      <p role="status" aria-live="polite" className="mt-2 text-sm font-semibold">
        {progress ?? (result && `${result.sent} ${result.sent === 1 ? "foto enviada" : "fotos enviadas"}.`)}
      </p>
      {result && result.failures.length > 0 && (
        <div role="alert" className="b-overdue mt-2 rounded-md p-3 text-xs">
          <p className="font-semibold">Falharam {result.failures.length}:</p>
          <ul className="mt-1 break-words">{result.failures.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
