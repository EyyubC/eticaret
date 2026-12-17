import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { epostaDogrula } from "../../../../lib/uyelik"

// POST /store/uyelik/dogrula { anahtar }
// E-postadaki bağlantı vitrinde /hesap/dogrula?anahtar=... sayfasını açar; sayfa bu ucu çağırır.
// Giriş gerekmez (bağlantı başka cihazda açılabilir). Aynı bağlantı tekrar açılırsa yine başarılı döner.
// 200: { dogrulandi: true, eposta, baglanan_siparis }   400: bağlantı geçersiz / süresi dolmuş
export async function POST(req: MedusaRequest<{ anahtar?: string }>, res: MedusaResponse) {
  const { musteri, baglanan } = await epostaDogrula(req.scope, req.body?.anahtar)
  res.json({ dogrulandi: true, eposta: musteri.email, baglanan_siparis: baglanan })
}
