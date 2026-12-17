import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { panelOzeti } from "../../../../lib/iade"
import { IADE } from "../../../../modules/iade"

// GET /admin/panel/iadeler?durum=bekliyor|onaylandi|ulasti|tamamlandi|reddedildi — en yeni önce.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const durum = (req.query as any).durum as string | undefined
  const talepler = await (req.scope.resolve(IADE) as any).listIadeTalebis(durum ? { durum } : {}, { order: { created_at: "DESC" }, take: 300 })
  res.json({ talepler: (talepler as any[]).map(panelOzeti) })
}
