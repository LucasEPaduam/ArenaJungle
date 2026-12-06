import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/seo";

/** Libera tudo: as áreas internas ficam fora do Google pelo noindex de cada página (bloquear aqui impediria o Google de lê-lo). */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${siteOrigin()}/sitemap.xml` };
}
