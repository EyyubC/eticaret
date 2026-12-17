import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { TEKRAR_GONDERIM_SANIYE, dogrulamaGonder, dogrulandiMi, hesapMusterisi } from "../../../../lib/uyelik"

// POST /store/hesap/dogrulama-gonder → onay e-postasını yeniden gönderir (dakikada en çok bir kez).
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const m = await hesapMusterisi(req.scope, req.auth_context?.actor_id)
  if (dogrulandiMi(m)) return res.json({ gonderildi: false, zaten_dogrulandi: true })
  const son = Date.parse(m.metadata?.dogrulama_gonderim ?? "")
  if (son && Date.now() - son < TEKRAR_GONDERIM_SANIYE * 1000) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Onay e-postası az önce gönderildi. Bir dakika sonra yeniden dene.")
  }
  res.json({ gonderildi: await dogrulamaGonder(req.scope, m), zaten_dogrulandi: false })
}
