import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { talepAc } from "../../../lib/iade"
import { iadeYanit } from "./hata"

// POST /store/iadeler — iade ya da numara değişimi talebi aç. Sözleşme CL-033.
// { no, eposta?, tur: "iade"|"degisim", sebep, aciklama?, kalemler: [{ item_id, adet?, yeni_numara? }], fotograflar?: [{ veri }] }
// Üye girişliyse kendi siparişi için eposta gerekmez; misafir sipariş no + e-postayla açar. → 201 { talep }
export async function POST(req: AuthenticatedMedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  await iadeYanit(res, async () => ({ talep: await talepAc(req.scope, req.body ?? {}, req.auth_context?.actor_id || undefined) }), 201)
}
