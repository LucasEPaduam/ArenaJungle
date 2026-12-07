import type { MetadataRoute } from "next";
import { PWA_BG, PWA_ICONS, pwaIconPath, type PwaIcon, type PwaIconFile } from "@/lib/pwaIcons";

/** App instalável (ícone na tela inicial). Sem service worker: o app instalado só abre o site em tela cheia. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = (file: PwaIconFile) => {
    const { size, purpose }: PwaIcon = PWA_ICONS[file];
    return { src: pwaIconPath(file), sizes: `${size}x${size}`, type: "image/png", purpose };
  };
  return {
    name: "Arena Jungle",
    short_name: "Arena Jungle",
    description: "Área do aluno da Arena Jungle: check-in nas aulas, plano e pagamentos.",
    lang: "pt-BR",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: PWA_BG,
    theme_color: PWA_BG,
    icons: [icon("icon-192.png"), icon("icon-512.png"), icon("icon-maskable-512.png")],
  };
}
