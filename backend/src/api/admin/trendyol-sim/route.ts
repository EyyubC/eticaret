import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { trendyolSatisIsle } from "../../../lib/trendyol-sim"

// POST /admin/trendyol-sim { siparis_no, sku, adet } — sahte Trendyol satışı (yalnız yerel deneme).
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = req.body as { siparis_no: string; sku: string; adet?: number }
  res.json(await trendyolSatisIsle(req.scope, { siparis_no: b.siparis_no, sku: b.sku, adet: b.adet ?? 1 }))
}
