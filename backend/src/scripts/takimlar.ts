import { readFileSync } from "node:fs"
import { ExecArgs } from "@medusajs/framework/types"
import { Modules, ProductStatus } from "@medusajs/framework/utils"
import { createInventoryLevelsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { kartlariEkle, KurulumSonucu } from "../lib/katalog-kur"
import { KARTLAR, sku, VARSAYILAN_STOK } from "../lib/katalog-verisi"

import { STUDYO } from "../lib/studyo"

// Mevcut yerel mağazada: npx medusa exec ./src/scripts/takimlar.ts
export default async function takimlar({ container }: ExecArgs) {
  const { location_id, sales_channel_id }: KurulumSonucu = JSON.parse(readFileSync(".yerel.json", "utf8"))
  if (!location_id || !sales_channel_id) throw new Error("Yerel mağaza bilgileri eksik")
  const product = container.resolve(Modules.PRODUCT)
  const inventory = container.resolve(Modules.INVENTORY)
  const eski = "tas-tokali-siyah"
  const kartlar = [...KARTLAR.filter(k => k.model === "stiletto-takim"), ...STUDYO]
  const mevcut = await product.listProducts({ handle: [eski, ...kartlar.map(k => k.handle)] }, { take: kartlar.length + 1 })
  const eksik = kartlar.filter(k => !mevcut.some(p => p.handle === k.handle))
  if (eksik.length) {
    const gereken = [...new Set(eksik.flatMap(k => k.seckiler))]
    const kategoriler = await product.listProductCategories({ handle: gereken })
    const kategoriId = Object.fromEntries(kategoriler.map(c => [c.handle, c.id]))
    const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
    if (!profile || gereken.some(ad => !kategoriId[ad])) throw new Error("Seçki veya kargo profili eksik")
    await kartlariEkle(container, eksik, kategoriId, profile.id, sales_channel_id)
  }

  // Tekrar çalıştırıldığında mevcut stok ve fiyatları değiştirme.
  const skus = kartlar.flatMap(k => k.numaralar.map(n => sku(k, n)))
  const items = await inventory.listInventoryItems({ sku: skus }, { take: skus.length })
  if (items.length !== skus.length) throw new Error("Katalog stok kayıtlarını kontrol edin")
  const levels = await inventory.listInventoryLevels({ location_id, inventory_item_id: items.map(i => i.id) }, { take: items.length })
  const yeni = items.filter(i => !levels.some(l => l.inventory_item_id === i.id))
  if (yeni.length) {
    await createInventoryLevelsWorkflow(container).run({ input: {
      inventory_levels: yeni.map(i => ({ location_id, inventory_item_id: i.id, stocked_quantity: VARSAYILAN_STOK })),
    } })
  }
  const kaldir = mevcut.find(p => p.handle === eski)
  if (kaldir && kaldir.status !== ProductStatus.DRAFT) {
    await updateProductsWorkflow(container).run({ input: { products: [{ id: kaldir.id, status: ProductStatus.DRAFT }] } })
  }
}
