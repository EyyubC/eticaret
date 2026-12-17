import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { yorumOzetleri } from "../../../../lib/yorum"

// GET /store/yorumlar/ozet?handles=a,b → { ozetler: { [handle]: { ortalama, adet } } }
// handles verilmezse yayındaki tüm ürünler. Ürün kartlarındaki yıldızlar için. Sözleşme CL-029.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await yorumOzetleri(req.scope, (req.query as any).handles))
}
