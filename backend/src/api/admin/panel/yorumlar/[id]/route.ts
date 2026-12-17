import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { panelYorumIslem } from "../../../../../lib/yorum"

// POST /admin/panel/yorumlar/:id { islem?: "yayinla" | "gizle", yanit?: string | null }
// Yayınlanan değerlendirme vitrinde görünür ve ortalamaya girer; gizlenen silinmez. Boş yanıt, mağaza yanıtını kaldırır.
export async function POST(req: MedusaRequest<{ islem?: string; yanit?: string | null }>, res: MedusaResponse) {
  res.json({ yorum: await panelYorumIslem(req.scope, req.params.id, req.body ?? {}) })
}
