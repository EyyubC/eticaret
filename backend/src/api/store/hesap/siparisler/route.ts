import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { hesapMusterisi, hesapSiparisleri } from "../../../../lib/uyelik"

// GET /store/hesap/siparisler → { siparisler: [...] } yeniden eskiye.
// Her öğe /store/siparis-takip yanıtıyla aynı biçimde: no, asama, tarih, toplam, urunler, tahmini_kargo_tarihi, kargo (DHL).
// Ödemesi tamamlanmamış siparişler gösterilmez.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const m = await hesapMusterisi(req.scope, req.auth_context?.actor_id)
  res.json({ siparisler: await hesapSiparisleri(req.scope, m.id) })
}
