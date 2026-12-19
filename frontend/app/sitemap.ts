import type { MetadataRoute } from "next";
import { seoGorseli, siteHaritasi } from "../lib/seo";

const xmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };
const xml = (value: string) => value.replace(/[&<>"']/g, character => xmlEntities[character]);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const harita = await siteHaritasi();
  if (!harita) throw new Error("Site haritası alınamadı");
  if (!harita.dizinlensin) return [];

  return harita.adresler.map(({ adres, guncelleme, gorseller }) => ({
    url: xml(adres),
    lastModified: guncelleme ?? undefined,
    images: gorseller?.flatMap(adresGorsel => {
      const gorsel = seoGorseli(adresGorsel, adres);
      return gorsel ? [xml(gorsel)] : [];
    }),
  }));
}
