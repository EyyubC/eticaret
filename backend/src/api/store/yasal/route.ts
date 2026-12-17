import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AVUKAT_NOTU, BELGELER, YASAL_SAYFA_YOLU, YASAL_SURUM } from "../../../lib/yasal"

// GET /store/yasal → { surum, avukat_notu, belgeler: [{ kod, baslik, ozet, yol }] }
// Alt bilgideki (footer) yasal bağlantılar için. Sayfa adresi önerisi: /yasal/<kod>.
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ surum: YASAL_SURUM, avukat_notu: AVUKAT_NOTU,
    belgeler: BELGELER.map((b) => ({ kod: b.kod, baslik: b.baslik, ozet: b.ozet, yol: YASAL_SAYFA_YOLU(b.kod) })) })
}
