import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { MAGAZA_ADI } from "../../../../../lib/eposta"
import { epostaAyarOku, gercekGonderim, resendGonder } from "../../../../../lib/eposta-ayar"

// POST /admin/panel/eposta-ayarlari/deneme { kime } → { gonderildi: true, id } ya da { gonderildi: false, hata }
// Ayarların doğru olduğunu görmek için Resend ile doğrudan bir deneme e-postası gönderir (müşteri e-postalarına karışmaz).
export async function POST(req: MedusaRequest<{ kime?: string }>, res: MedusaResponse) {
  const kime = String(req.body?.kime ?? "").trim().toLowerCase()
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(kime)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Deneme için geçerli bir e-posta adresi yaz")
  const ayar = await epostaAyarOku()
  if (!gercekGonderim(ayar)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Önce API anahtarını ve gönderen adresini kaydet")
  try {
    const id = await resendGonder(ayar, {
      kime,
      konu: `${MAGAZA_ADI} deneme e-postası`,
      html: `<p>Bu bir deneme e-postasıdır. Bunu görüyorsan ${MAGAZA_ADI} mağazasının e-postaları müşterilere gidiyor.</p>`,
      metin: `Bu bir deneme e-postasıdır. Bunu görüyorsan ${MAGAZA_ADI} mağazasının e-postaları müşterilere gidiyor.`,
    })
    res.json({ gonderildi: true, id })
  } catch (e: any) {
    res.json({ gonderildi: false, hata: e?.message ?? String(e) })
  }
}
