import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { simCall } from "../../../../../modules/sim-common/client"
import { ODEME_IZLEME } from "../../../../../modules/odeme-izleme"
import { DENEME_SAGLAYICI, PAYTR_SAGLAYICI, durumSorgu, paytrAyarOku } from "../../../../../lib/paytr"

// GET /store/carts/:id/odeme-durumu
// Ödeme dönüş ve sipariş takip sayfası için tek kaynak. Müşterinin dönüşü veya adres çubuğundaki
// parametreler ödeme kanıtı sayılmaz; durum sipariş kaydından ve sağlayıcıya sorularak hesaplanır.
// durum: bekliyor | onaylandi | incelemede | iade | hata
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const izleme: any = req.scope.resolve(ODEME_IZLEME)
  const sim = process.env.SIM_BANK_URL || "http://127.0.0.1:9500"
  const sepetId = req.params.id

  const { data: [cart] } = await query.graph({
    entity: "cart",
    fields: ["id", "payment_collection.payment_sessions.provider_id", "payment_collection.payment_sessions.data",
      "payment_collection.payment_sessions.status", "payment_collection.payment_sessions.created_at",
      "payment_collection.payment_sessions.payment.id", "payment_collection.payment_sessions.payment.captured_at",
      "payment_collection.payment_sessions.payment.canceled_at",
      "payment_collection.payments.id", "payment_collection.payments.data", "payment_collection.payments.canceled_at",
      "payment_collection.payments.refunds.id"],
    filters: { id: sepetId },
  })
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Sepet bulunamadı: ${sepetId}`)
  // Medusa iade sonrası yeni boş oturum açabilir; bu yüzden tüm oturumlara bakılır.
  const oturumlar = [...((cart as any).payment_collection?.payment_sessions ?? [])]
    .sort((a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at))
  const oturum = oturumlar.find((x: any) => x.data?.token) ?? oturumlar[0]
  if (!oturum) return res.json({ sepet_id: sepetId, durum: "bekliyor", saglayici: null, siparis: null })

  const saglayici = "kart"
  const { data: oc } = await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: sepetId } })
  const siparisId = oc[0]?.order_id
  let siparis: any = null
  if (siparisId) {
    const { data: [o] } = await query.graph({ entity: "order", fields: ["id", "display_id", "status", "total"], filters: { id: siparisId } })
    siparis = o
  }
  const odemeler: any[] = ((cart as any).payment_collection?.payments ?? []).filter(Boolean)
  const tahsilEdildi = oturumlar.some((x: any) => x.payment?.captured_at && !x.payment?.canceled_at)
  if (siparis) siparis.payment_status = tahsilEdildi ? "captured" : "awaiting"
  const kayitlar = await izleme.listIzlemeKaydis({ sepet_id: sepetId })
  const acikInceleme = kayitlar.filter((k: any) => k.durum === "acik")
  const iadeEdildi = kayitlar.some((k: any) => k.tur === "siparise_donmeyen_tahsilat_iade")

  let durum: string
  if (siparis?.status === "canceled") durum = "iade"
  else if (siparis && tahsilEdildi) durum = "onaylandi"
  else if (acikInceleme.length) durum = "incelemede"
  else if (siparis) durum = "bekliyor"
  else if (iadeEdildi || odemeler.some((p: any) => p.canceled_at || (p.refunds?.length ?? 0) > 0)) durum = "iade"
  else {
    const sonuclar = await Promise.all(oturumlar.filter((x: any) => x.data?.token && x.provider_id === DENEME_SAGLAYICI)
      .map((x: any) => simCall(sim, "/cf/retrieve", { token: x.data.token })))
    // PayTR: reddedilen kartı müşteri ödeme formunda görür ve yeniden dener; burada yalnız iade durumu sorulur.
    const paytrAyar = await paytrAyarOku()
    const paytr = await Promise.all(oturumlar.filter((x: any) => x.data?.merchant_oid && x.provider_id === PAYTR_SAGLAYICI)
      .map((x: any) => durumSorgu(paytrAyar, x.data.merchant_oid).catch(() => null)))
    if (sonuclar.some((r) => r.cancelled || (r.refunds?.length ?? 0) > 0) || paytr.some((r) => r?.odendi && r.iade_tl > 0)) durum = "iade"
    else if (sonuclar.length && !paytr.length && sonuclar.every((r) => r.paymentStatus === "FAILURE")) durum = "hata"
    else durum = "bekliyor" // INIT veya ödendi ama sipariş henüz kurulmadı (bildirim/mutabakat bekleniyor)
  }

  res.json({
    sepet_id: sepetId, durum, saglayici,
    siparis: siparis ? { id: siparis.id, no: siparis.display_id, durum: siparis.status, odeme_durumu: siparis.payment_status, toplam: siparis.total } : null,
    inceleme: acikInceleme.map((k: any) => ({ tur: k.tur, aciklama: k.aciklama })),
  })
}
