import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { belgeOlustur, sepetDegerleri } from "../../../../lib/yasal"

// GET /store/yasal/:kod[?cart_id=…]
// kod: on-bilgilendirme | mesafeli-satis | kvkk-aydinlatma | iade-degisim | cerez-politikasi | gizlilik-politikasi | uyelik-sozlesmesi
// { kod, baslik, ozet, surum, taslak, avukat_notu, eksik_bilgiler, bolumler: [{ baslik, metin: string[] }] }
// Ödeme adımında cart_id verilirse ön bilgilendirme ve sözleşmede alıcı, ürünler ve toplam tutar doldurulur.
// Doldurulmamış şirket bilgileri metinde [Şirket unvanı] gibi görünür ve eksik_bilgiler'de listelenir.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const cartId = String((req.query as any).cart_id ?? "").trim()
  let siparis: Record<string, string | null> | null = null
  if (cartId) {
    siparis = await sepetDegerleri(req.scope.resolve(ContainerRegistrationKeys.QUERY), cartId)
    if (!siparis) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Sepet bulunamadı")
  }
  const belge = await belgeOlustur(req.scope, req.params.kod, siparis)
  if (!belge) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Belge bulunamadı")
  res.json(belge)
}
