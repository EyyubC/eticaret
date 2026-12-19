import { readFileSync } from "node:fs"
import { ExecArgs } from "@medusajs/framework/types"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { KurulumSonucu } from "../lib/katalog-kur"
import { kaldirilanNumaralariSil } from "../lib/numara-temizle"
import takimlar from "./takimlar"

// Kurulu yerel mağazayı yeni sürüme getirir. Guncelle.cmd her güncellemede çalıştırır; tekrar çalışması zararsızdır.
// Siparişler, sepetler ve ayarlar korunur.
export default async function veriGuncelle(args: ExecArgs) {
  const { container } = args
  const log = container.resolve("logger")

  // T-CG-008: stiletto takımları ekle, taş tokalı modeli yayından kaldır.
  await takimlar(args)

  // 35 ve 41 numara mağazada yok (Eyyüb, 2026-12-17).
  log.info(`Kaldırılan numara varyantı: ${await kaldirilanNumaralariSil(container)}`)

  const { region_id }: KurulumSonucu = JSON.parse(readFileSync(".yerel.json", "utf8"))

  // Havale/EFT kaldırıldı (Eyyüb, 2026-12-15): bölgede yalnız kart kalır.
  await updateRegionsWorkflow(container).run({ input: {
    selector: { id: region_id }, update: { payment_providers: ["pp_system_default", "pp_iyzico-sim_iyzico-sim", "pp_paytr_paytr"] },
  } })
  // Stok sayılarına DOKUNULMAZ (T-CL-025). Eskiden her güncellemede 1000'in altındaki numaralar 1000'e
  // çıkarılıyordu; satılan adetler her yayında siliniyordu. Yeni ürünler ve numaralar stoklarını
  // oluşturuldukları yerde alır (katalog-kur, takimlar, panelden ürün ekleme: VARSAYILAN_STOK).
  log.info("Veri güncellendi (stoklar olduğu gibi korundu)")
}
