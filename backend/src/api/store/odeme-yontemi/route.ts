import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DENEME_SAGLAYICI, PAYTR_SAGLAYICI, paytrAyarOku, paytrHazir } from "../../../lib/paytr"

// GET /store/odeme-yontemi → { saglayici: "paytr" | "deneme", provider_id, test_modu }
// Vitrin "Kartla öde"de hangi ödeme sağlayıcısıyla oturum açacağını buradan öğrenir.
// PayTR mağaza bilgileri panelden girilene kadar deneme ödemesi (benzetim bankası) kullanılır.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const a = await paytrAyarOku()
  if (paytrHazir(a)) return res.json({ saglayici: "paytr", provider_id: PAYTR_SAGLAYICI, test_modu: a.test_modu })
  res.json({ saglayici: "deneme", provider_id: DENEME_SAGLAYICI, test_modu: true })
}
