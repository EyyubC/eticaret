import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { urunYorumlari } from "../../../lib/yorum"

// GET /store/yorumlar?handle=…&siralama=yeni|yuksek|dusuk|yorumlu&limit=10&offset=0
// → { ozet: { adet, ortalama, dagilim, kalip }, yorumlar: [...], toplam }. Yalnız yayındaki değerlendirmeler. Sözleşme CL-029.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, unknown>
  res.json(await urunYorumlari(req.scope, q.handle, q.siralama, q.limit, q.offset))
}
