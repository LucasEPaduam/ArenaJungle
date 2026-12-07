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
import { pwaIconPath } from "@/lib/pwaIcons";
import { HOME_DESCRIPTION, HOME_TITLE, siteOrigin } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: { default: HOME_TITLE, template: "%s | Arena Jungle" },
  description: HOME_DESCRIPTION,
  // "./" = o endereço da própria página, no domínio de metadataBase
  alternates: { canonical: "./" },
  openGraph: { type: "website", siteName: "Arena Jungle", locale: "pt_BR", title: HOME_TITLE, description: HOME_DESCRIPTION, url: "./" },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: HOME_DESCRIPTION },
  icons: { icon: "/brand/mark.png", apple: { url: pwaIconPath("apple-touch-icon.png"), sizes: "180x180", type: "image/png" } },
  // "black": barra de status preta com o cabeçalho escuro logo abaixo (o conteúdo não passa por baixo dela)
  appleWebApp: { capable: true, title: "Arena Jungle", statusBarStyle: "black" },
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
