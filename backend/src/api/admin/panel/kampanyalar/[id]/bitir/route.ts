import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kampanyaBitir } from "../../../../../../lib/kampanya"

// POST /admin/panel/kampanyalar/:id/bitir — "Şimdi bitir": fiyatlar hemen normale döner.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({ kampanya: await kampanyaBitir(req.scope, req.params.id) })
}
