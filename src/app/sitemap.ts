import type { MetadataRoute } from "next";
import { siteOrigin, sitemapUrls } from "@/lib/seo";

/** Só as páginas públicas indexáveis; sem datas de modificação. */
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapUrls(siteOrigin()).map((url) => ({ url }));
}
