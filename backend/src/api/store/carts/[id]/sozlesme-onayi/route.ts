import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateCartWorkflow } from "@medusajs/medusa/core-flows"
import { istemciIp } from "../../../../../lib/paytr"
import { ONAY_BELGELERI, onayKaydi, sozlesmeKopyalari } from "../../../../../lib/sozlesme"
import { YASAL_SURUM } from "../../../../../lib/yasal"

// POST /store/carts/:id/sozlesme-onayi { belgeler: ["on-bilgilendirme", "mesafeli-satis"], surum }
// Müşteri ödeme adımında onay kutusunu işaretleyip "Kartla öde"ye bastığında çağrılır (T-CL-026).
// Sunucu kendi saatini, istemci IP'sini, metin sürümünü ve o anki sepet tutarını sepete yazar; sipariş oluşunca
// kayıt siparişe geçer. surum vitrindeki metnin sürümüdür; sunucudakiyle aynı değilse 409 (metin güncellenmiş).
// 200: { sozlesme_onayi: { surum, belgeler, zaman, ip, tutar } }
export async function POST(req: MedusaRequest<{ belgeler?: string[]; surum?: string }>, res: MedusaResponse) {
  const g = req.body ?? {}
  if (!ONAY_BELGELERI.every((b) => Array.isArray(g.belgeler) && g.belgeler.includes(b))) {
    return res.status(400).json({ type: "invalid_data", kod: "sozlesme_onayi", message: "İki belgenin de onaylanması gerekiyor" })
  }
  if (g.surum && g.surum !== YASAL_SURUM) {
    return res.status(409).json({ type: "conflict", kod: "sozlesme_surumu", message: "Sözleşme metni güncellendi. Sayfayı yenileyip yeniden oku." })
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [cart] } = await query.graph({ entity: "cart", fields: ["id", "completed_at", "total", "metadata"], filters: { id: req.params.id } })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Sepet bulunamadı: ${req.params.id}`)
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Sepet tamamlanmış")
  const kayit = onayKaydi(Number(cart.total), istemciIp(req.headers as any, req.ip ?? req.socket?.remoteAddress) || null)
  const kopyalar = await sozlesmeKopyalari(req.scope, query, cart.id)
  if (kopyalar.length !== ONAY_BELGELERI.length) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Sipariş belgeleri hazırlanamadı")
  await updateCartWorkflow(req.scope).run({
    input: { id: cart.id, metadata: { ...((cart as any).metadata ?? {}), sozlesme_onayi: { ...kayit, kopyalar } } },
  })
  res.json({ sozlesme_onayi: kayit })
}
