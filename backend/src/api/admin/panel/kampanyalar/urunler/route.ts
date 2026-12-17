import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { formUrunleri } from "../../../../../lib/kampanya"

// GET /admin/panel/kampanyalar/urunler?haric=kmp_… — form için ürünler: normal fiyat ve son 30 günün en düşük fiyatı.
// `haric`: düzenlenen kampanya (kendi fiyatı hesaba katılmaz).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const haric = typeof req.query.haric === "string" ? req.query.haric : undefined
  res.json({ urunler: await formUrunleri(req.scope, haric) })
}
