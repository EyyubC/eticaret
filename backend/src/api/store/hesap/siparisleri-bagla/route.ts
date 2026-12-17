import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { hesapMusterisi, misafirSiparisleriniBagla } from "../../../../lib/uyelik"

// POST /store/hesap/siparisleri-bagla → üye olmadan aynı e-postayla verilmiş siparişleri hesaba ekler.
// Yalnız e-postası onaylanmış hesapta çalışır (onay anında da kendiliğinden yapılır). { baglanan_siparis }
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const m = await hesapMusterisi(req.scope, req.auth_context?.actor_id)
  res.json({ baglanan_siparis: await misafirSiparisleriniBagla(req.scope, m) })
}
