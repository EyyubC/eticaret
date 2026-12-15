import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { simCall } from "../modules/sim-common/client"
import { ODEME_IZLEME } from "../modules/odeme-izleme"
import type OdemeIzlemeService from "../modules/odeme-izleme/service"

// Ödeme mutabakatı: Medusa'nın kendiliğinden yapmadığı işleri yapar (T-CL-002 bulguları, CG-007).
// Sağlayıcıya her zaman yeniden sorulur; bildirime veya müşterinin dönüş sayfasına güvenilmez.
//  1. Para alınmış ama sipariş yok: önce siparişi kurmayı dener (kayıp bildirim), olmazsa bir kez iade eder.
//  Havale/EFT 2026-12-15 kararıyla kaldırıldı; yalnız kart ödemesi izlenir.
// Gerçek sürümde sim çağrılarının yerini iyzico CF retrieve alır.

const KART = "pp_iyzico-sim_iyzico-sim"
const simUrl = () => process.env.SIM_BANK_URL || "http://127.0.0.1:9500"

export type MutabakatSecenek = { simdi?: Date; bekleme_ms?: number }
export type MutabakatRaporu = {
  kurtarilan_siparis: any[]; iade: any[]; izlemeye_alinan: any[]; atlanan: number
}

export async function mutabakatCalistir(container: any, sec: MutabakatSecenek = {}): Promise<MutabakatRaporu> {
  const simdi = sec.simdi ?? new Date()
  const bekleme = sec.bekleme_ms ?? 2 * 60_000 // müşterinin dönüş sayfasına ve bildirime pay
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const locking = container.resolve(Modules.LOCKING)
  const izleme: OdemeIzlemeService = container.resolve(ODEME_IZLEME)
  const rapor: MutabakatRaporu = { kurtarilan_siparis: [], iade: [], izlemeye_alinan: [], atlanan: 0 }

  const izle = async (kayit: { tur: string; anahtar: string; [k: string]: unknown }) => {
    if (await izleme.kaydetBirKez(kayit)) rapor.izlemeye_alinan.push(kayit)
  }

  const { data: oturumlar } = await query.graph({
    entity: "payment_session",
    fields: ["id", "provider_id", "status", "data", "created_at", "payment_collection_id", "payment.id", "payment.captured_at"],
    filters: { provider_id: [KART] },
  })

  for (const s of oturumlar as any[]) {
    // Aynı oturum için mutabakat ve bildirim işleme aynı anda çalışmasın.
    await locking.execute(`mutabakat:${s.id}`, async () => {
      const { data: l } = await query.graph({ entity: "cart_payment_collection", fields: ["cart_id"], filters: { payment_collection_id: s.payment_collection_id } })
      const sepetId = l[0]?.cart_id as string | undefined
      const { data: oc } = sepetId ? await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: sepetId } }) : { data: [] as any[] }
      const siparisId = oc[0]?.order_id as string | undefined
      const d = s.data ?? {}

      await kart(s, d, sepetId, siparisId)
    }, { timeout: 30 })
  }

  return rapor

  async function kart(s: any, d: any, sepetId?: string, siparisId?: string) {
    if (siparisId || !d.token) return void rapor.atlanan++
    if (simdi.getTime() - new Date(s.created_at).getTime() < bekleme) return void rapor.atlanan++
    const r = await simCall(simUrl(), "/cf/retrieve", { token: d.token })
    if (r.paymentStatus !== "SUCCESS" || r.cancelled || (r.refunds?.length ?? 0) > 0) return void rapor.atlanan++

    // Para alınmış, sipariş yok. Önce siparişi kurmayı dene (kayıp bildirim veya kapanan sekme).
    try {
      const { result } = await completeCartWorkflow(container).run({ input: { id: sepetId! } })
      rapor.kurtarilan_siparis.push({ sepet_id: sepetId, siparis_id: result?.id })
      await izle({ tur: "kayip_bildirim_kurtarildi", anahtar: r.paymentId, saglayici: "kart", sepet_id: sepetId, siparis_id: result?.id, tutar: Number(r.paidPrice), durum: "tamamlandi" })
      logger.warn(`[mutabakat] Bildirimi kaybolan ödeme siparişe dönüştü: ${result?.id}`)
      return
    } catch (e: any) {
      logger.warn(`[mutabakat] Sipariş kurulamadı (${String(e?.message).slice(0, 100)}); iade yoluna geçiliyor`)
    }

    // Medusa'nın kendi telafi adımı az önce iade etmiş olabilir: yeniden sor.
    const yeni = await simCall(simUrl(), "/cf/retrieve", { token: d.token })
    if (yeni.cancelled || (yeni.refunds?.length ?? 0) > 0) return void rapor.atlanan++

    // Aynı tahsilat bir kez iade edilir: önce kayıt, sonra para hareketi.
    const ilk = await izleme.kaydetBirKez({ tur: "siparise_donmeyen_tahsilat_iade", anahtar: r.paymentId, saglayici: "kart", sepet_id: sepetId, tutar: Number(r.paidPrice), aciklama: "Para alındı, sipariş kurulamadı (ör. son çift başkasına gitti); iade edildi" })
    if (!ilk) return void rapor.atlanan++
    // iyzico: aynı gün "iptal", sonraki günlerde "iade". Benzetimde ikisi de parayı geri verir.
    await simCall(simUrl(), "/cf/cancel", { paymentId: r.paymentId })
    if (s.payment?.id) await container.resolve(Modules.PAYMENT).cancelPayment(s.payment.id).catch(() => undefined)
    const [k] = await izleme.listIzlemeKaydis({ tur: "siparise_donmeyen_tahsilat_iade", anahtar: r.paymentId })
    await izleme.updateIzlemeKaydis({ id: k.id, durum: "tamamlandi" })
    rapor.iade.push({ sepet_id: sepetId, odeme_no: r.paymentId, tutar: Number(r.paidPrice) })
    logger.warn(`[mutabakat] Siparişe dönmeyen kart ödemesi iade edildi: ${r.paymentId}`)
  }
}
