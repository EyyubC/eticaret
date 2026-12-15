import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { urunleriGetir } from "../../../../lib/panel-urun"

// GET /admin/panel/urunler — fiyat, yayın durumu ve numara aç/kapa bilgisiyle tüm ürünler.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ urunler: await urunleriGetir(req.scope) })
}
