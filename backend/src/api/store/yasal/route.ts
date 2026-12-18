import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AVUKAT_NOTU, BELGELER, YASAL_SAYFA_YOLU, YASAL_SURUM, saticiBilgileri } from "../../../lib/yasal"

// GET /store/yasal → { surum, avukat_notu, satici: { magaza_adi, unvan, adres, telefon, eposta, … }, belgeler: [{ kod, baslik, ozet, yol }] }
// Alt bilgideki (footer) yasal bağlantılar için. Sayfa adresi önerisi: /yasal/<kod>.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ surum: YASAL_SURUM, avukat_notu: AVUKAT_NOTU, satici: await saticiBilgileri(req.scope),
    belgeler: BELGELER.map((b) => ({ kod: b.kod, baslik: b.baslik, ozet: b.ozet, yol: YASAL_SAYFA_YOLU(b.kod) })) })
}
