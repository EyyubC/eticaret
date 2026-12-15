import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, QueryContext, getVariantAvailability } from "@medusajs/framework/utils"

// POST /store/carts/:id/kontrol
// Ödemeye geçmeden ve sepet sayfası açılırken her satırı stok ve güncel fiyata göre denetler.
// Sepeti değiştirmez; vitrin satır bazlı uyarı gösterir, müşteri onayı olmadan satır silinmez.
//   ok            : satır olduğu gibi alınabilir
//   stok_yetersiz : istenen adet yok, `mevcut` kadar var
//   tukendi       : hiç stok yok
//   fiyat_degisti : sepetteki birim fiyat güncel fiyattan farklı (`guncel_fiyat`)
//   fiyat_yok     : güncel fiyat bulunamadı (ödeme öncesi durdurulmalı)
// Bir satırda birden çok sorun olabilir: hepsi `sorunlar` içinde, en önemlisi `durum` alanında.
// `uygun` yalnız sepet boş değilse, tamamlanmamışsa ve her satır `ok` ise true'dur; değilse `neden` doldurulur.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({
    entity: "cart",
    fields: ["id", "region_id", "currency_code", "sales_channel_id", "completed_at",
      "items.id", "items.variant_id", "items.quantity", "items.unit_price", "items.title", "items.variant_sku",
      "items.variant.manage_inventory"],
    filters: { id: req.params.id },
  })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Sepet bulunamadı: ${req.params.id}`)

  const items = (cart.items ?? []).filter(Boolean) as any[]
  const variantIds = [...new Set(items.map((i) => i.variant_id).filter(Boolean))]
  const availability = variantIds.length && cart.sales_channel_id
    ? await getVariantAvailability(query, { variant_ids: variantIds, sales_channel_id: cart.sales_channel_id })
    : {}
  const { data: variants } = variantIds.length ? await query.graph({
    entity: "product_variant",
    fields: ["id", "calculated_price.calculated_amount"],
    filters: { id: variantIds },
    context: { calculated_price: QueryContext({ region_id: cart.region_id, currency_code: cart.currency_code }) },
  }) : { data: [] }
  const guncel = Object.fromEntries(variants.map((v: any) => [v.id, v.calculated_price?.calculated_amount ?? null]))

  // Aynı varyant birden çok satırda olabilir (ör. ayrı eklenmiş); stok toplam istenene göre denetlenir.
  const istenen: Record<string, number> = {}
  for (const i of items) istenen[i.variant_id] = (istenen[i.variant_id] ?? 0) + Number(i.quantity)

  const satirlar = items.map((i) => {
    const takip = i.variant?.manage_inventory !== false
    const mevcut = takip ? (availability[i.variant_id]?.availability ?? 0) : null
    const fiyat = guncel[i.variant_id]
    const sorunlar: string[] = []
    if (mevcut !== null && mevcut <= 0) sorunlar.push("tukendi")
    else if (mevcut !== null && istenen[i.variant_id] > mevcut) sorunlar.push("stok_yetersiz")
    if (fiyat == null) sorunlar.push("fiyat_yok")
    else if (Number(fiyat) !== Number(i.unit_price)) sorunlar.push("fiyat_degisti")
    const durum = sorunlar[0] ?? "ok"
    return {
      satir_id: i.id, variant_id: i.variant_id, sku: i.variant_sku, ad: i.title,
      adet: Number(i.quantity), mevcut, birim_fiyat: Number(i.unit_price), guncel_fiyat: fiyat, durum, sorunlar,
    }
  })

  const tamamlandi = !!cart.completed_at
  const neden = tamamlandi ? "sepet_tamamlandi" : !satirlar.length ? "sepet_bos" : satirlar.some((x) => x.durum !== "ok") ? "satir_sorunu" : null
  res.json({ sepet_id: cart.id, tamamlandi, uygun: neden === null, neden, satirlar })
}
