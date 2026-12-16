import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { MedusaError } from "@medusajs/framework/utils"
import { MUSTERI_HATA_MESAJI, sepetMusteriDogrula } from "../../lib/musteri-bilgisi"

// Sipariş hangi yoldan açılırsa açılsın (tarayıcı dönüşü, ödeme bildirimi, mutabakat) müşteri bilgisi yeniden denetlenir.
// Eksik veya hatalıysa sipariş oluşmaz; Medusa alınmış ödemeyi kendi telafi adımıyla geri verir.
completeCartWorkflow.hooks.validate(({ cart }) => {
  const sonuc = sepetMusteriDogrula(cart as any)
  if (!sonuc.gecerli) {
    const alanlar = Object.entries(sonuc.alanlar).map(([a, h]) => `${a}:${h}`).join(", ")
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `${MUSTERI_HATA_MESAJI} (${alanlar})`)
  }
})
