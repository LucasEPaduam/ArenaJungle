import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const SHARE_ALT = "Arena Jungle: Cross Training em Manaus (Novo Aleixo)";
export const SHARE_SIZE = { width: 1200, height: 630 };

/** Imagem de compartilhamento: logo sobre o fundo escuro da identidade (--bg do tema dark). Sem fonte nem imagem externa. */
export async function shareImage() {
  const logo = `data:image/png;base64,${(await readFile(join(process.cwd(), "public/brand/logo-dark.png"))).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0a0b08" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" width={386} height={360} />
        <div style={{ marginTop: 28, fontSize: 38, color: "#d9c7a2" }}>Cross Training em Manaus · Novo Aleixo</div>
      </div>
    ),
    SHARE_SIZE,
  );
}
