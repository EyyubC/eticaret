// Google'da görünme (SEO) altyapısı (T-CL-018). Vitrin bu verilerle sitemap.xml, robots.txt,
// sayfa başlıkları ve ürün yapısal verisini (schema.org Product, JSON-LD) üretir.
// Sitenin adresi VITRIN_URL ortam değişkeninden (e-postalarla aynı) okunur; alan adı alınınca yalnız orası değişir.

export { MAGAZA_ADI } from "./eposta"
import { MAGAZA_ADI } from "./eposta"
export const siteAdresi = () => (process.env.VITRIN_URL || "http://127.0.0.1:3000").replace(/\/+$/, "")
// Alan adı alınana kadar site arama motorlarına kapalı tutulur (yerel deneme yanlışlıkla dizine girmesin).
export const dizinlensin = () => process.env.SEO_ACIK === "1" || process.env.SEO_ACIK === "true"

import { BELGELER, YASAL_SAYFA_YOLU } from "./yasal"
export const SABIT_SAYFALAR = ["/", "/hakkimizda", "/iletisim", "/iade-degisim", ...BELGELER.map((b) => YASAL_SAYFA_YOLU(b.kod))]

const kisalt = (s: string, n: number) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim()
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…"
}

const mutlak = (yol: string | null | undefined) =>
  !yol ? null : /^https?:\/\//.test(yol) ? yol : `${siteAdresi()}${yol.startsWith("/") ? "" : "/"}${yol}`

// Ürün sayfası için başlık, açıklama, kanonik adres, paylaşım görseli ve JSON-LD.
// `urun`, katalogUrunleri() kartıdır. Panelden fotoğraf yüklenmemişse görsel vitrin klasöründen (/urunler/<handle>/1.jpg) varsayılır.
export function urunSeo(urun: any) {
  const renk = urun.renk?.ad ? ` ${urun.renk.ad}` : ""
  const baslik = kisalt(`${urun.ad}${renk && !String(urun.ad).includes(urun.renk.ad) ? renk : ""} | ${MAGAZA_ADI}`, 60)
  const parcalar = [
    urun.aciklama,
    urun.topuk_tipi ? `${urun.topuk_tipi === "ince" ? "İnce" : urun.topuk_tipi === "blok" ? "Blok" : urun.topuk_tipi} topuk${urun.topuk_cm ? ` ${urun.topuk_cm} cm` : ""}.` : null,
    urun.stokta_numaralar?.length ? `Numaralar: ${urun.stokta_numaralar.join(", ")}.` : null,
    "DHL ile kargo, 14 gün içinde iade.",
  ].filter(Boolean)
  const aciklama = kisalt(parcalar.join(" "), 160)
  const adres = `${siteAdresi()}/urun/${urun.handle}`
  const gorseller = (urun.gorseller?.length ? urun.gorseller : [urun.gorsel ?? `/urunler/${urun.handle}/1.jpg`]).map(mutlak).filter(Boolean)
  const stokta = (urun.stokta_numaralar ?? []).length > 0

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: urun.ad,
    description: aciklama,
    url: adres,
    image: gorseller,
    productGroupID: urun.model ?? urun.handle,
    variesBy: ["https://schema.org/size"],
    brand: { "@type": "Brand", name: MAGAZA_ADI },
    ...(urun.renk?.ad ? { color: urun.renk.ad } : {}),
    hasVariant: (urun.varyantlar ?? []).filter((v: any) => v.fiyat != null).map((v: any) => ({
      "@type": "Product",
      sku: v.sku,
      name: `${urun.ad}${v.renk ? ` ${v.renk}` : ""} ${v.numara} numara`,
      size: v.numara,
      ...(v.renk ? { color: v.renk } : {}),
      offers: {
        "@type": "Offer",
        url: `${adres}?numara=${v.numara}`,
        price: Number(v.fiyat).toFixed(2),
        priceCurrency: "TRY",
        availability: v.stok === null || v.stok > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: "TR",
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 14,
          returnMethod: "https://schema.org/ReturnByMail",
          returnFees: "https://schema.org/FreeReturn",
        },
      },
    })),
  }

  return {
    baslik, aciklama, kanonik: adres, gorsel: gorseller[0] ?? null,
    stokta, dizinlensin: dizinlensin(),
    og: { "og:type": "product", "og:title": baslik, "og:description": aciklama, "og:url": adres, "og:image": gorseller[0] ?? null, "og:locale": "tr_TR" },
    json_ld: jsonLd,
  }
}

// Site haritası: vitrin bunu sitemap.xml'e çevirir. Tarihler ISO biçiminde.
export function siteHaritasi(urunler: any[], kampanyalar: { adres: string; guncelleme?: string | null }[], sabit = SABIT_SAYFALAR) {
  const site = siteAdresi()
  return {
    site, dizinlensin: dizinlensin(),
    adresler: [
      ...sabit.map((y) => ({ adres: `${site}${y}`, tur: "sayfa", guncelleme: null as string | null })),
      ...urunler.map((u) => ({ adres: `${site}/urun/${u.handle}`, tur: "urun", guncelleme: u.guncelleme ?? null,
        gorseller: (u.gorseller?.length ? u.gorseller : [`/urunler/${u.handle}/1.jpg`]).map(mutlak) })),
      ...kampanyalar.map((k) => ({ adres: `${site}/kampanya/${k.adres}`, tur: "kampanya", guncelleme: k.guncelleme ?? null })),
    ],
    robots: dizinlensin()
      ? `User-agent: *\nDisallow: /panel\nDisallow: /hesap\nDisallow: /takip\nSitemap: ${site}/sitemap.xml\n`
      : "User-agent: *\nDisallow: /\n",
  }
}
