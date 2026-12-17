import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kampanyaGetir, kampanyaGuncelle, kampanyaSil, type KampanyaGirdisi } from "../../../../../lib/kampanya"

// GET /admin/panel/kampanyalar/:id — ürün satırlarıyla (normal, kampanya fiyatı, oran, 30 gün uyarısı).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ kampanya: await kampanyaGetir(req.scope, req.params.id) })
}

// POST /admin/panel/kampanyalar/:id — değiştir (gönderilmeyen alanlar aynı kalır). Biten kampanya değişmez.
export async function POST(req: MedusaRequest<KampanyaGirdisi>, res: MedusaResponse) {
  res.json({ kampanya: await kampanyaGuncelle(req.scope, req.params.id, req.body ?? {}) })
}

// DELETE /admin/panel/kampanyalar/:id — yalnız başlamamış kampanya.
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await kampanyaSil(req.scope, req.params.id)
  res.json({ id: req.params.id, silindi: true })
}
