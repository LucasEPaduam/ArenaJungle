import { describe, expect, it } from "vitest";
import { SITE } from "../config/site";
import { gymJsonLd, HOME_DESCRIPTION, HOME_TITLE, jsonLdScript, parseAddress, PUBLIC_ROUTES, siteOrigin, sitemapUrls } from "./seo";

describe("siteOrigin", () => {
  it("usa NEXT_PUBLIC_SITE_URL sem a barra final", () => {
    expect(siteOrigin({ NEXT_PUBLIC_SITE_URL: "https://www.arenajunglecross.com.br/" })).toBe("https://www.arenajunglecross.com.br");
  });

  it("sem a variável: localhost no desenvolvimento e o domínio principal em produção", () => {
    expect(siteOrigin({ NODE_ENV: "development" })).toBe("http://localhost:3000");
    expect(siteOrigin({ NEXT_PUBLIC_SITE_URL: " ", NODE_ENV: "production" })).toBe("https://www.arenajunglecross.com.br");
  });
});

describe("textos da página inicial", () => {
  it("título e descrição do pedido; descrição curta o bastante para o Google", () => {
    expect(HOME_TITLE).toBe("Arena Jungle | Cross Training em Manaus (Novo Aleixo)");
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(`${HOME_TITLE} ${HOME_DESCRIPTION}`).not.toMatch(/crossfit/i);
  });
});

describe("JSON-LD", () => {
  const origin = "https://www.arenajunglecross.com.br";
  const ld = gymJsonLd(origin);

  it("ExerciseGym com os dados de site.ts", () => {
    expect(ld).toMatchObject({
      "@context": "https://schema.org",
      "@type": "ExerciseGym",
      name: "Arena Jungle",
      url: origin,
      logo: `${origin}/brand/logo-dark.png`,
      telephone: "+5592985949927",
      description: HOME_DESCRIPTION,
      sameAs: ["https://www.instagram.com/arenajunglee/"],
      address: { "@type": "PostalAddress", streetAddress: "Rua B-5, N° 8, Novo Aleixo", addressLocality: "Manaus", addressRegion: "AM", postalCode: "69058-586", addressCountry: "BR" },
    });
  });

  it("não inventa horário, preço nem avaliação", () => {
    const text = JSON.stringify(ld);
    for (const key of ["openingHours", "priceRange", "aggregateRating", "review", "ratingValue"]) expect(text).not.toContain(key);
  });

  it("o CEP vem de site.ts", () => {
    expect(SITE.postalCode).toBe("69058-586");
  });

  it("escapa o '<' para ninguém fechar a tag <script>", () => {
    const out = jsonLdScript({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });

  it("endereço fora do formato esperado não gera endereço quebrado", () => {
    expect(parseAddress("Rua sem formato")).toBeNull();
    expect(parseAddress(SITE.address)).toEqual({ streetAddress: "Rua B-5, N° 8, Novo Aleixo", addressLocality: "Manaus", addressRegion: "AM" });
  });
});

describe("sitemap", () => {
  it("só as páginas públicas, com a home no mesmo formato do canonical", () => {
    expect(sitemapUrls("https://www.arenajunglecross.com.br")).toEqual([
      "https://www.arenajunglecross.com.br",
      "https://www.arenajunglecross.com.br/cadastro",
      "https://www.arenajunglecross.com.br/privacidade",
    ]);
  });

  it("nunca lista áreas internas", () => {
    for (const path of PUBLIC_ROUTES) expect(path).not.toMatch(/^\/(admin|aluno|painel|entrar|auth)/);
  });
});
