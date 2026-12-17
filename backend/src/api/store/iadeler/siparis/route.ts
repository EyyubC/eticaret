import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SEBEPLER, ayarlariOku, kargoOdeyen, siparisDogrula, siparisGorunumu } from "../../../../lib/iade"

// POST /store/iadeler/siparis { no, eposta? } — talep formu için sipariş, seçilebilir ürünler/numaralar ve önceki talepler.
export async function POST(req: AuthenticatedMedusaRequest<{ no?: unknown; eposta?: unknown }>, res: MedusaResponse) {
  const o = await siparisDogrula(req.scope, req.body ?? {}, req.auth_context?.actor_id || undefined)
  const a = await ayarlariOku(req.scope)
  res.json({
    ...(await siparisGorunumu(req.scope, o, a)),
    kurallar: {
      sure_gun: a.sure_gun,
      sebepler: Object.entries(SEBEPLER).map(([kod, ad]) => ({ kod, ad })),
      // Geri gönderim kargo ücretini kim öder (kusurlu / yanlış ürün her zaman mağaza).
      kargo_ucreti: { iade: kargoOdeyen({ tur: "iade", sebep: "begenmedim" }, a), degisim: kargoOdeyen({ tur: "degisim", sebep: "kucuk" }, a) },
    },
  })
}
