import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, QueryContext, getVariantAvailability } from "@medusajs/framework/utils"
import { KARGOYA_VERILIS_IS_GUNU } from "../../../lib/katalog-verisi"

// GET /store/katalog?numara=38&renk=siyah&secki=ofis&kategori=stiletto&kalip=dar&stokta=1&handle=…
// Vitrin için sade katalog. Her ürün bir karttır (tek renk); kart adresi = handle.
// Aynı modelin diğer renk kartları `diger_renkler` ile gelir. Numara/stok tablosu tek yanıtta.
// Fiyat, stok ve vergi sunucudan gelir; tutarlar TL (KDV dahil), kuruş değil.

const slug = (s: string) =>
  s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ö/g, "o").replace(/ç/g, "c").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

const numaraSirala = (a: string, b: string) => Number(a) - Number(b) || a.localeCompare(b)

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const q = req.query as Record<string, string | undefined>
  const salesChannelIds: string[] = (req as any).publishable_key_context?.sales_channel_ids ?? []
  if (!salesChannelIds.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Yayın anahtarı bir satış kanalına bağlı değil")
  }
  const salesChannelId = salesChannelIds[0]

  let regionId = q.region_id
  if (!regionId) {
    const { data: regions } = await query.graph({ entity: "region", fields: ["id"], filters: { currency_code: "try" } })
    regionId = regions[0]?.id
  }

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id", "handle", "title", "description", "thumbnail", "metadata", "created_at",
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

  // Aynı modelin diğer renk kartları (ürün sayfasındaki renk seçici için).
  for (const u of urunler as any[]) {
    u.diger_renkler = u.model
      ? (urunler as any[]).filter((x) => x.model === u.model && x.handle !== u.handle).map((x) => ({ handle: x.handle, renk: x.renk }))
      : []
  }

  const stokta = q.stokta === "1" || q.stokta === "true"
  const uygun = (v: any) =>
    (!q.numara || v.numara === q.numara) && (!q.renk || v.renk_slug === q.renk) && (!stokta || v.stok === null || v.stok > 0)
  const sonuc = urunler.filter((u: any) =>
    (!q.handle || u.handle === q.handle) && (!q.secki || u.seckiler.includes(q.secki)) && (!q.kalip || u.kalip === q.kalip) &&
    (!q.kategori || u.kategori === q.kategori) && (!q.topuk_tipi || u.topuk_tipi === q.topuk_tipi) &&
    ((!q.numara && !q.renk && !stokta) || u.varyantlar.some(uygun)))

  res.json({
    urunler: sonuc,
    sayi: sonuc.length,
    filtreler: {
      numaralar: [...tumNumaralar].sort(numaraSirala),
      renkler: [...tumRenkler].map(([s, ad]) => ({ slug: s, ad })).sort((a, b) => a.ad.localeCompare(b.ad, "tr")),
      seckiler: [...new Map(visible.flatMap((p: any) => p.categories ?? []).map((c: any) => [c.handle, { handle: c.handle, ad: c.name }])).values()],
      kategoriler: [...new Map(urunler.filter((u: any) => u.kategori).map((u: any) => [u.kategori, { kod: u.kategori, ad: u.kategori_ad }])).values()],
      topuk_tipleri: [...new Set(urunler.map((u: any) => u.topuk_tipi).filter(Boolean))],
    },
  })
}
