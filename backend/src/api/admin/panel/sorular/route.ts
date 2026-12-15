import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { URUN_SORU } from "../../../../modules/urun-soru"

// GET /admin/panel/sorular?durum=bekliyor|cevaplandi|gizli
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const durum = (req.query as any).durum as string | undefined
  const sorular = await (req.scope.resolve(URUN_SORU) as any).listSorus(durum ? { durum } : {}, { order: { created_at: "DESC" }, take: 300 })
  res.json({ sorular })
}
