import { cache } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { GET as ayarlar } from "../app/api/ayar/route";
import { studioSources } from "./catalog";

type SiteHaritasi = {
  dizinlensin: boolean;
  robots: string;
  adresler: { adres: string; guncelleme: string | null; gorseller?: string[] }[];
};

type UrunSeo = {
  baslik: string;
  aciklama: string;
  kanonik: string;
  dizinlensin: boolean;
  og: { "og:image": string | null; "og:locale": string };
  json_ld: Record<string, unknown> & { image: string[] };
};

export const noindex = { index: false, follow: false };
const index = { index: true, follow: true };

async function seoOku<T>(yol: string): Promise<T | null> {
  await connection();
  try {
    const ayar = await ayarlar();
    if (!ayar.ok) return null;
    const { backend, publishable_key } = await ayar.json();
    const yanit = await fetch(new URL(yol, backend), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { "x-publishable-api-key": publishable_key },
    });
    return yanit.ok ? await yanit.json() as T : null;
  } catch {
    return null;
  }
}

export const siteHaritasi = cache(() => seoOku<SiteHaritasi>("/store/seo/site-haritasi"));
export const urunSeo = cache((handle: string) =>
  seoOku<UrunSeo>("/store/seo/urun/" + encodeURIComponent(handle)));

export async function sayfaSeo(yol: string, metadata: Metadata = {}): Promise<Metadata> {
  const harita = await siteHaritasi();
  const kanonik = harita?.adresler.find(({ adres }) => new URL(adres).pathname === yol)?.adres;
  return kanonik ? {
    ...metadata,
    alternates: { canonical: kanonik },
    robots: harita?.dizinlensin ? index : noindex,
  } : { ...metadata, robots: noindex };
}

export function seoGorseli(adres: string, kanonik: string) {
  const url = new URL(adres);
  // Backend, mağazayla gelen WebP kapakları için eski .jpg adresini döndürebilir.
  if (url.origin !== new URL(kanonik).origin || !/^\/urunler\/[^/]+\/1\.jpg$/.test(url.pathname)) return adres;
  url.pathname = url.pathname.replace(/\.jpg$/, ".webp");
  return studioSources.has(url.pathname) ? url.href : undefined;
}

export function urunMetadata(seo: UrunSeo | null): Metadata {
  if (!seo) return { robots: noindex };
  const gorsel = seo.og["og:image"] && seoGorseli(seo.og["og:image"], seo.kanonik);
  return {
    title: { absolute: seo.baslik },
    description: seo.aciklama,
    alternates: { canonical: seo.kanonik },
    robots: seo.dizinlensin ? index : noindex,
    openGraph: {
      title: seo.baslik,
      description: seo.aciklama,
      url: seo.kanonik,
      locale: seo.og["og:locale"],
      images: gorsel ? [gorsel] : undefined,
    },
  };
}
