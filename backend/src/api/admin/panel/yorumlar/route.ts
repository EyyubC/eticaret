import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { URUN_YORUM } from "../../../../modules/urun-yorum"

// GET /admin/panel/yorumlar?durum=bekliyor|yayinda|gizli — en son değişen önce.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const durum = (req.query as any).durum as string | undefined
  const yorumlar = await (req.scope.resolve(URUN_YORUM) as any).listYorums(durum ? { durum } : {}, { order: { updated_at: "DESC" }, take: 300 })
  res.json({ yorumlar })
}
