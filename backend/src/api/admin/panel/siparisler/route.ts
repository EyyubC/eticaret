import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SEKMELER, siparisleriGetir, siparisOzeti } from "../../../../lib/panel"

// GET /admin/panel/siparisler?sekme=yeni|hazirlaniyor|kargoda|teslim|iptal
// Ödemesi tamamlanmamış sepet siparişleri (odeme_bekliyor) listelenmez.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sekme = String((req.query as any).sekme ?? "yeni")
  const ozetler = (await siparisleriGetir(req.scope)).map((o) => siparisOzeti(o))
  const sayilar = Object.fromEntries(SEKMELER.map((s) => [s, ozetler.filter((o) => o.asama === s).length]))
  const liste = ozetler.filter((o) => o.asama === sekme)
  // Yeni ve hazırlanan siparişlerde en eski önce gelir (önce o kargoya verilmeli).
  if (sekme === "yeni" || sekme === "hazirlaniyor") liste.reverse()
  res.json({ sekme, sayilar, siparisler: liste })
}
