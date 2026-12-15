import { readFileSync } from "node:fs"
import { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { updateInventoryLevelsWorkflow, updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { KurulumSonucu } from "../lib/katalog-kur"
import { VARSAYILAN_STOK } from "../lib/katalog-verisi"
import takimlar from "./takimlar"

// Kurulu yerel mağazayı yeni sürüme getirir. Guncelle.cmd her güncellemede çalıştırır; tekrar çalışması zararsızdır.
// Siparişler, sepetler ve ayarlar korunur.
export default async function veriGuncelle(args: ExecArgs) {
  const { container } = args
  const log = container.resolve("logger")

  // T-CG-008: stiletto takımları ekle, taş tokalı modeli yayından kaldır.
  await takimlar(args)

  // Stok (Eyyüb, 2026-12-15): her numara en az VARSAYILAN_STOK. Daha yüksek bir değer elle girildiyse korunur.
  const { location_id, region_id }: KurulumSonucu = JSON.parse(readFileSync(".yerel.json", "utf8"))

  // Havale/EFT kaldırıldı (Eyyüb, 2026-12-15): bölgede yalnız kart kalır.
  await updateRegionsWorkflow(container).run({ input: {
    selector: { id: region_id }, update: { payment_providers: ["pp_system_default", "pp_iyzico-sim_iyzico-sim"] },
  } })
  const inventory = container.resolve(Modules.INVENTORY)
  const levels = await inventory.listInventoryLevels({ location_id }, { take: 100000 })
  const dusuk = levels.filter((l) => Number(l.stocked_quantity) < VARSAYILAN_STOK)
  if (dusuk.length) {
    await updateInventoryLevelsWorkflow(container).run({ input: {
      updates: dusuk.map((l) => ({ id: l.id, location_id, inventory_item_id: l.inventory_item_id, stocked_quantity: VARSAYILAN_STOK })),
    } })
  }
  log.info(`Veri güncellendi: ${dusuk.length} numaranın stoğu ${VARSAYILAN_STOK} yapıldı`)
}
