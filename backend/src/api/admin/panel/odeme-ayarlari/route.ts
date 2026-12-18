import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { paytrAyarOku, paytrAyarYaz, paytrOzeti } from "../../../../lib/paytr"

// GET /admin/panel/odeme-ayarlari → { bagli, merchant_id, parola_sonu, gizli_anahtar_sonu, test_modu, bildirim_url }
// PayTR mağaza bilgileri. Parola ve gizli anahtar hiçbir zaman geri gönderilmez, yalnız son 4 karakteri.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json(paytrOzeti(await paytrAyarOku()))
}

// POST /admin/panel/odeme-ayarlari { merchant_id?, merchant_key?, merchant_salt?, test_modu?, sil? }
// Boş parola/gizli anahtar eskisini korur. sil: true PayTR'yi kapatır (site deneme ödemesine döner). Yanıt GET ile aynı.
export async function POST(req: MedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  res.json(paytrOzeti(await paytrAyarYaz(req.body ?? {})))
}
