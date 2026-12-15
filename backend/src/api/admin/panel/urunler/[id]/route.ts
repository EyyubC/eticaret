import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { urunGuncelle, type UrunGuncelle } from "../../../../../lib/panel-urun"

// POST /admin/panel/urunler/:id  { fiyat?: TL, yayinda?: boolean, numaralar?: { [variant_id]: acik } }
export async function POST(req: MedusaRequest<UrunGuncelle>, res: MedusaResponse) {
  res.json({ urun: await urunGuncelle(req.scope, req.params.id, req.body ?? {}) })
}
