import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { YASAL_EN_AZ_GUN, ayarlariOku, ayarlariYaz } from "../../../../lib/iade"

// GET /admin/panel/iade-ayarlari → { ayarlar, yasal_en_az_gun }
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ ayarlar: await ayarlariOku(req.scope), yasal_en_az_gun: YASAL_EN_AZ_GUN })
}

// POST /admin/panel/iade-ayarlari { sure_gun?, degisim_kargo?, iade_kargo?, adres?, gonderim_notu? }
export async function POST(req: MedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  res.json({ ayarlar: await ayarlariYaz(req.scope, req.body ?? {}), yasal_en_az_gun: YASAL_EN_AZ_GUN })
}
