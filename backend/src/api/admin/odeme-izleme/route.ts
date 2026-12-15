import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ODEME_IZLEME } from "../../../modules/odeme-izleme"

// GET /admin/odeme-izleme?durum=acik — insan kararı bekleyen ödeme ve stok olayları.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const izleme: any = req.scope.resolve(ODEME_IZLEME)
  const q = req.query as Record<string, string | undefined>
  const kayitlar = await izleme.listIzlemeKaydis(q.durum ? { durum: q.durum } : {}, { order: { created_at: "DESC" }, take: 200 })
  res.json({ kayitlar })
}
