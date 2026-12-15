import { Modules } from "@medusajs/framework/utils"
import { ODEME_IZLEME } from "../modules/odeme-izleme"

// Trendyol ortak stok riskinin yerel benzetimi. Canlı Trendyol bağlantısı YOK.
// Gerçek sürümde bu girdiler Trendyol Satıcı API'sinden periyodik çekilen siparişlerden gelir.
// Aynı Trendyol siparişi iki kez gelirse stok bir kez düşer.
export async function trendyolSatisIsle(container: any, g: { siparis_no: string; sku: string; adet: number }) {
  const inventory = container.resolve(Modules.INVENTORY)
  const izleme = container.resolve(ODEME_IZLEME)
  const ilk = await izleme.kaydetBirKez({ tur: "trendyol_siparis", anahtar: g.siparis_no, durum: "tamamlandi", aciklama: `${g.sku} × ${g.adet}`, veri: g })
  if (!ilk) return { islendi: false, neden: "tekrar" }

  const [item] = await inventory.listInventoryItems({ sku: g.sku })
  if (!item) {
    await izleme.kaydetBirKez({ tur: "trendyol_stok", anahtar: `${g.siparis_no}:sku`, aciklama: `Sitede olmayan SKU: ${g.sku}`, veri: g })
    return { islendi: false, neden: "sku_yok" }
  }
  const [level] = await inventory.listInventoryLevels({ inventory_item_id: item.id })
  const stok = Number(level.stocked_quantity), rezerve = Number(level.reserved_quantity)
  const yeni = Math.max(0, stok - g.adet)
  await inventory.updateInventoryLevels([{ inventory_item_id: item.id, location_id: level.location_id, stocked_quantity: yeni }])

  // Sitede bu numaradan ayrılmış (ödenmiş/bekleyen) sipariş, kalan stoktan fazlaysa biri karşılanamaz.
  const asim = rezerve > yeni || stok < g.adet
  if (asim) {
    await izleme.kaydetBirKez({ tur: "trendyol_stok", anahtar: g.siparis_no, tutar: null,
      aciklama: `Ortak stok aşıldı: ${g.sku} stok ${stok} → ${yeni}, sitede ayrılmış ${rezerve}. Bir sipariş karşılanamaz.`, veri: { ...g, stok, yeni, rezerve } })
  }
  return { islendi: true, sku: g.sku, onceki_stok: stok, yeni_stok: yeni, sitede_ayrilmis: rezerve, asim }
}
