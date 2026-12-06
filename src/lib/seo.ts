/** SEO: funções puras (sem rede) para a origem do site, o JSON-LD e o sitemap. Os dados vêm de config/site.ts. */
import { SITE } from "../config/site";

export const HOME_TITLE = "Arena Jungle | Cross Training em Manaus (Novo Aleixo)";
export const HOME_DESCRIPTION =
  "Box de Cross Training no Novo Aleixo, Manaus. Turmas de até 12 alunos, Kids e Adapt+, ambiente acolhedor para quem está começando. Faça uma aula experimental.";

/** Páginas públicas que o Google pode indexar (caminhos como no canonical de cada uma). */
export const PUBLIC_ROUTES = ["/", "/cadastro", "/privacidade"] as const;

/** Endereço do site sem barra final. Sem NEXT_PUBLIC_SITE_URL: localhost no desenvolvimento e o domínio principal em produção. */
export function siteOrigin(env: { NEXT_PUBLIC_SITE_URL?: string; NODE_ENV?: string } = process.env): string {
  const set = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (set) return set.replace(/\/+$/, "");
  return env.NODE_ENV === "production" ? SITE.url : "http://localhost:3000";
}

/** "Rua B-5, N° 8 - Novo Aleixo, Manaus - AM" → rua+bairro, cidade e estado. null se o formato mudar. */
export function parseAddress(address: string) {
  const [street, place, region] = address.split(" - ").map((s) => s.trim());
  const [neighborhood, city] = (place ?? "").split(",").map((s) => s.trim());
  if (!street || !neighborhood || !city || !region) return null;
  return { streetAddress: `${street}, ${neighborhood}`, addressLocality: city, addressRegion: region };
}

export function gymJsonLd(origin: string) {
  const place = parseAddress(SITE.address);
  return {
    "@context": "https://schema.org",
    "@type": "ExerciseGym",
    name: SITE.name,
    url: origin,
    logo: `${origin}/brand/logo-dark.png`,
    telephone: `+${SITE.whatsapp}`,
    description: HOME_DESCRIPTION,
    ...(place && { address: { "@type": "PostalAddress", ...place, postalCode: SITE.postalCode, addressCountry: "BR" } }),
    sameAs: [`https://www.instagram.com/${SITE.instagramHandle.replace(/^@/, "")}/`],
  };
}

/** JSON para <script type="application/ld+json">: o "<" vira < e não dá para fechar a tag. */
export const jsonLdScript = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");

/** URLs do sitemap, no mesmo formato do canonical que o Next gera (home sem "/" final: o Next a remove). Sem datas. */
export const sitemapUrls = (origin: string) => PUBLIC_ROUTES.map((path) => (path === "/" ? origin : `${origin}${path}`));
