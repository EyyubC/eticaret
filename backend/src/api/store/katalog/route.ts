import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { katalogUrunleri, numaraSirala } from "../../../lib/katalog-oku"

// GET /store/katalog?numara=38&renk=siyah&secki=ofis&kategori=stiletto&kalip=dar&stokta=1&handle=…
// Vitrin için sade katalog. Her ürün bir karttır (tek renk); kart adresi = handle.
// Aynı modelin diğer renk kartları `diger_renkler` ile gelir. Numara/stok tablosu tek yanıtta.
// Fiyat, stok ve vergi sunucudan gelir; tutarlar TL (KDV dahil), kuruş değil.

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  const salesChannelIds: string[] = (req as any).publishable_key_context?.sales_channel_ids ?? []
  if (!salesChannelIds.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Yayın anahtarı bir satış kanalına bağlı değil")
  }
  const { urunler, visible, tumNumaralar, tumRenkler } =
    await katalogUrunleri(req.scope.resolve("query"), salesChannelIds[0], q.region_id)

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
