import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { isPwaIconFile, PWA_BG, PWA_ICONS } from "@/lib/pwaIcons";

/** Ícones do app instalável: logo (public/brand/logo-dark.png) centralizado sobre o fundo escuro, sem transparência. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(PWA_ICONS).map((file) => ({ file }));

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!isPwaIconFile(file)) return new Response("Not found", { status: 404 });
  const { size, fill } = PWA_ICONS[file];
  const logo = `data:image/png;base64,${(await readFile(join(process.cwd(), "public/brand/logo-dark.png"))).toString("base64")}`;
  const box = Math.round(size * fill);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: PWA_BG }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} alt="" width={box} height={Math.round((box * 1280) / 1374)} />
      </div>
    ),
    { width: size, height: size },
  );
}
