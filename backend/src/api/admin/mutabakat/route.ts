import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { mutabakatCalistir } from "../../../lib/mutabakat"

// POST /admin/mutabakat — mutabakatı hemen çalıştırır. Yerel denemede `simdi` ile zaman ileri alınabilir.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body ?? {}) as { simdi?: string; bekleme_ms?: number }
  res.json(await mutabakatCalistir(req.scope, { simdi: b.simdi ? new Date(b.simdi) : undefined, bekleme_ms: b.bekleme_ms }))
}
