import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { vitrinKampanyasi, yayindakiKampanyalar } from "../../../../lib/kampanya"

// GET /store/kampanyalar/:adres — kampanya sayfası: bilgiler ve kampanyadaki ürünlerin kart adresleri (handle).
// Bitmiş ya da başlamamış kampanya 404 döner (vitrin "Bu kampanya sona erdi" gösterir).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const k = (await yayindakiKampanyalar(req.scope)).find((x: any) => x.adres === req.params.adres)
  if (!k) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Kampanya bulunamadı ya da sona erdi")
  const query = req.scope.resolve("query")
  const ids = (k.urunler ?? []).map((x: any) => x.product_id)
  const { data } = ids.length ? await query.graph({ entity: "product", fields: ["id", "handle"], filters: { id: ids, status: "published" } }) : { data: [] }
  res.json({ kampanya: { ...vitrinKampanyasi(k), urunler: data.map((p: any) => p.handle) } })
}
