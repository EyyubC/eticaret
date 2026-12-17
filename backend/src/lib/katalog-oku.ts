import { QueryContext, getVariantAvailability } from "@medusajs/framework/utils"
import { KARGOYA_VERILIS_IS_GUNU } from "./katalog-verisi"

// Vitrin kataloğunun sunucu tarafı: /store/katalog ve SSS ürün önerisi aynı veriyi kullanır.
export const slug = (s: string) =>
  s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

export const numaraSirala = (a: string, b: string) => Number(a) - Number(b) || a.localeCompare(b)

export async function katalogUrunleri(query: any, salesChannelId: string, bolge?: string) {
  let regionId = bolge
  if (!regionId) {
    const { data: regions } = await query.graph({ entity: "region", fields: ["id"], filters: { currency_code: "try" } })
    regionId = regions[0]?.id
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id", "handle", "title", "description", "thumbnail", "images.url", "images.rank", "metadata", "created_at",
      "categories.handle", "categories.name",
      "variants.id", "variants.sku", "variants.manage_inventory", "variants.allow_backorder",
      "variants.options.value", "variants.options.option.title",
      "variants.calculated_price.calculated_amount", "variants.calculated_price.original_amount",
      "variants.calculated_price.currency_code", "variants.calculated_price.is_calculated_price_tax_inclusive",
      "sales_channels.id",
    ],
    filters: { status: "published" },
    context: { variants: { calculated_price: QueryContext({ region_id: regionId, currency_code: "try" }) } },
  })

  const visible = products.filter((p: any) => p.sales_channels?.some((s: any) => s?.id === salesChannelId))
  const variantIds = visible.flatMap((p: any) => p.variants.map((v: any) => v.id))
  const availability = variantIds.length
    ? await getVariantAvailability(query, { variant_ids: variantIds, sales_channel_id: salesChannelId })
    : {}

  const tumNumaralar = new Set<string>()
  const tumRenkler = new Map<string, string>()

  const urunler = visible.map((p: any) => {
    const varyantlar = p.variants.map((v: any) => {
      const opt = (t: string) => v.options?.find((o: any) => o.option?.title === t)?.value ?? null
      const renk = opt("Renk")
      const numara = opt("Numara")
      const stok = v.manage_inventory ? (availability[v.id]?.availability ?? 0) : null
      if (numara) tumNumaralar.add(numara)
      if (renk) tumRenkler.set(slug(renk), renk)
      return {
        id: v.id, sku: v.sku, renk, renk_slug: renk ? slug(renk) : null, numara,
        stok, // null = stok takibi yok (sınırsız)
        son_cift: stok === 1,
        fiyat: v.calculated_price?.calculated_amount ?? null,
        indirimsiz_fiyat: v.calculated_price?.original_amount ?? null,
      }
    }).sort((a: any, b: any) => (a.renk ?? "").localeCompare(b.renk ?? "", "tr") || numaraSirala(a.numara ?? "", b.numara ?? ""))
    const fiyatlar = varyantlar.map((v: any) => v.fiyat).filter((x: any) => x != null)
    const renkler = [...new Map(varyantlar.filter((v: any) => v.renk).map((v: any) => [v.renk_slug, { ad: v.renk, slug: v.renk_slug }])).values()]
    const md = p.metadata ?? {}
    return {
      id: p.id, handle: p.handle, kart_handle: p.handle, ad: p.title, aciklama: p.description,
      gorsel: p.thumbnail ?? null, // null: fotoğraflar vitrinde (frontend/public/urunler/<handle>/)
      // Panelden yüklenen fotoğraflar, sıralı (ilki kapak). Boşsa vitrin kendi klasöründeki fotoğrafları kullanır.
      gorseller: [...(p.images ?? [])].sort((a: any, b: any) => (a.rank ?? 0) - (b.rank ?? 0)).map((i: any) => i.url) as string[],
      model: md.model ?? null, kategori: md.kategori ?? null, kategori_ad: md.kategori_ad ?? null,
      renk: renkler[0] ?? null, renkler,
      seckiler: (p.categories ?? []).map((c: any) => c.handle),
      topuk_tipi: md.topuk_tipi ?? null, topuk_cm: md.topuk_cm ?? null, kalip: md.kalip ?? null, malzeme: md.malzeme ?? null,
      icerik: md.icerik ?? null, // "ayakkabi" | "ayakkabi+canta" (takım tek satır, tek fiyat)
      kargoya_verilis_is_gunu: Number(md.kargoya_verilis_is_gunu) || KARGOYA_VERILIS_IS_GUNU, // tahmini, vaat değil
      fiyat: { en_az: fiyatlar.length ? Math.min(...fiyatlar) : null, en_cok: fiyatlar.length ? Math.max(...fiyatlar) : null, para_birimi: "try", kdv_dahil: true },
      stokta_numaralar: [...new Set(varyantlar.filter((v: any) => v.stok === null || v.stok > 0).map((v: any) => v.numara))].sort(numaraSirala),
      varyantlar,
    }
  })

  // Yayındaki kampanyalar (T-CL-011): kampanya fiyatı Medusa fiyat listesinden `fiyat` olarak gelir,
  // üstü çizili normal fiyat `indirimsiz`; kart, rozet ve kampanya sayfası bağlantısı için `kampanya` eklenir.
  const simdi = new Date()
  const { data: kampanyalar } = await query.graph({ entity: "kampanya",
    fields: ["id", "ad", "adres", "baslangic", "bitis", "urunler", "rozet"] }).catch(() => ({ data: [] }))
  const yayinda = (kampanyalar as any[]).filter((k) => new Date(k.baslangic) <= simdi && simdi < new Date(k.bitis))
  for (const u of urunler as any[]) {
    const indirimli = u.varyantlar.filter((v: any) => v.fiyat != null && v.indirimsiz_fiyat != null && v.fiyat < v.indirimsiz_fiyat)
    const enUcuz = indirimli.sort((a: any, b: any) => a.fiyat - b.fiyat)[0]
    const k = enUcuz ? yayinda.find((x) => (x.urunler ?? []).some((y: any) => y.product_id === u.id)) : null
    u.fiyat.indirimsiz = enUcuz && u.fiyat.en_az === enUcuz.fiyat ? enUcuz.indirimsiz_fiyat : null
    u.kampanya = k && u.fiyat.indirimsiz ? {
      ad: k.ad, adres: k.adres, bitis: new Date(k.bitis).toISOString(), rozet: k.rozet,
      oran: Math.round((1 - u.fiyat.en_az / u.fiyat.indirimsiz) * 100),
      // Numaraya özel kampanyada indirimli numaralar; bütün numaralar indirimliyse null.
      numaralar: indirimli.length < u.varyantlar.length ? [...new Set(indirimli.map((v: any) => v.numara))].sort(numaraSirala) : null,
    } : null
  }

  // Aynı modelin diğer renk kartları (ürün sayfasındaki renk seçici için).
  for (const u of urunler as any[]) {
    u.diger_renkler = u.model
      ? (urunler as any[]).filter((x) => x.model === u.model && x.handle !== u.handle).map((x) => ({ handle: x.handle, renk: x.renk }))
      : []
  }


  return { urunler: urunler as any[], visible, tumNumaralar, tumRenkler }
}
