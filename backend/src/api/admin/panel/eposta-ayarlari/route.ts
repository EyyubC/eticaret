import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ayarOzeti, epostaAyarOku, epostaAyarYaz } from "../../../../lib/eposta-ayar"

// GET /admin/panel/eposta-ayarlari → { bagli, anahtar_var, anahtar_sonu, gonderen_adres, gonderen_ad, yanit_adresi }
// Gerçek e-posta gönderimi (Resend). API anahtarı hiçbir zaman geri gönderilmez, yalnız son 4 karakteri.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json(ayarOzeti(await epostaAyarOku()))
}

// POST /admin/panel/eposta-ayarlari { resend_anahtar?, gonderen_adres?, gonderen_ad?, yanit_adresi?, anahtari_sil? }
// Boş resend_anahtar eskisini korur. Yanıt GET ile aynı.
export async function POST(req: MedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  res.json(ayarOzeti(await epostaAyarYaz(req.body ?? {})))
}
