import type { Metadata, Viewport } from "next";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import "@fontsource/saira-stencil-one/400.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Arena Jungle — Treino • Foco • Evolução", template: "%s · Arena Jungle" },
  description: "Arena Jungle: treino em grupo com acompanhamento, turma Kids e Adapt+. Matricule-se online e acompanhe seu plano.",
  icons: { icon: "/brand/mark.png" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#0a0b08" }, { media: "(prefers-color-scheme: light)", color: "#faf8f2" }] };

const themeScript = `(function(){try{var t=localStorage.getItem('aj-theme');document.documentElement.dataset.theme=(t==='light'||t==='dark')?t:'dark'}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
