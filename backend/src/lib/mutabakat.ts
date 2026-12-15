import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow, completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { simCall, toKurus } from "../modules/sim-common/client"
import { ODEME_IZLEME } from "../modules/odeme-izleme"
import type OdemeIzlemeService from "../modules/odeme-izleme/service"

// Ödeme mutabakatı: Medusa'nın kendiliğinden yapmadığı işleri yapar (T-CL-002 bulguları, CG-007).
// Sağlayıcıya her zaman yeniden sorulur; bildirime veya müşterinin dönüş sayfasına güvenilmez.
//  1. Para alınmış ama sipariş yok: önce siparişi kurmayı dener (kayıp bildirim), olmazsa bir kez iade eder.
//  2. Süresi dolan, ödenmemiş havale siparişini iptal eder; stok ayrımı kalkar.
//  3. Geç, fazla, yanlış tutarlı ve eşleşmeyen havaleleri insan kararı için izleme listesine yazar.
// Gerçek sürümde sim çağrılarının yerini iyzico CF retrieve ve banka hareket kaynağı alır.

const KART = "pp_iyzico-sim_iyzico-sim"
const HAVALE = "pp_havale-sim_havale-sim"
const simUrl = () => process.env.SIM_BANK_URL || "http://127.0.0.1:9500"

export type MutabakatSecenek = { simdi?: Date; bekleme_ms?: number }
export type MutabakatRaporu = {
  kurtarilan_siparis: any[]; iade: any[]; iptal_edilen_havale: any[]; izlemeye_alinan: any[]; atlanan: number
}

export async function mutabakatCalistir(container: any, sec: MutabakatSecenek = {}): Promise<MutabakatRaporu> {
  const simdi = sec.simdi ?? new Date()
  const bekleme = sec.bekleme_ms ?? 2 * 60_000 // müşterinin dönüş sayfasına ve bildirime pay
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const locking = container.resolve(Modules.LOCKING)
  const izleme: OdemeIzlemeService = container.resolve(ODEME_IZLEME)
  const rapor: MutabakatRaporu = { kurtarilan_siparis: [], iade: [], iptal_edilen_havale: [], izlemeye_alinan: [], atlanan: 0 }

  const izle = async (kayit: { tur: string; anahtar: string; [k: string]: unknown }) => {
    if (await izleme.kaydetBirKez(kayit)) rapor.izlemeye_alinan.push(kayit)
  }

  const { data: oturumlar } = await query.graph({
    entity: "payment_session",
    fields: ["id", "provider_id", "status", "data", "created_at", "payment_collection_id", "payment.id", "payment.captured_at"],
    filters: { provider_id: [KART, HAVALE] },
  })

  for (const s of oturumlar as any[]) {
    // Aynı oturum için mutabakat ve bildirim işleme aynı anda çalışmasın.
    await locking.execute(`mutabakat:${s.id}`, async () => {
      const { data: l } = await query.graph({ entity: "cart_payment_collection", fields: ["cart_id"], filters: { payment_collection_id: s.payment_collection_id } })
      const sepetId = l[0]?.cart_id as string | undefined
      const { data: oc } = sepetId ? await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: sepetId } }) : { data: [] as any[] }
      const siparisId = oc[0]?.order_id as string | undefined
      const d = s.data ?? {}

      if (s.provider_id === KART) await kart(s, d, sepetId, siparisId)
      else await havale(s, d, sepetId, siparisId)
    }, { timeout: 30 })
  }

  // Referanssız veya bilinmeyen referanslı havaleler
  const e = await simCall(simUrl(), "/havale/eslesmeyen", {})
  for (const t of e.transfers ?? []) {
    await izle({ tur: "eslesmeyen_havale", anahtar: t.id, tutar: Number(t.amount), aciklama: `Referans eşleşmedi: ${t.reference ?? "yok"}`, veri: t })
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

  async function havale(s: any, d: any, sepetId?: string, siparisId?: string) {
    if (!d.reference) return void rapor.atlanan++
    const h = await simCall(simUrl(), "/havale/retrieve", { reference: d.reference })
    const transferler: any[] = h.transfers ?? []
    const sonTarih = new Date(d.deadline)
    const odendi = !!s.payment?.id
    const eslesenId = d.transferId

    for (const t of transferler) {
      const gec = new Date(t.at) > sonTarih
      const dogruTutar = toKurus(t.amount) === toKurus(d.amount)
      const ortak = { anahtar: t.id, saglayici: "havale", sepet_id: sepetId, siparis_id: siparisId, tutar: Number(t.amount), veri: { referans: d.reference, transfer: t } }
      if (t.id === eslesenId) continue
      if (gec) await izle({ tur: "gec_havale", ...ortak, aciklama: "Son ödeme zamanından sonra geldi; sevk başlamadı. Kabul veya iade kararı gerekli." })
      else if (odendi) await izle({ tur: "fazla_havale", ...ortak, aciklama: "Ödenmiş siparişe ikinci transfer; iade edilmeli." })
      else if (!dogruTutar) await izle({ tur: "yanlis_tutar", ...ortak, aciklama: `Beklenen ${d.amount} TL; sevk başlamadı.` })
    }

    if (siparisId && !odendi && sonTarih < simdi) {
      const { data: [o] } = await query.graph({ entity: "order", fields: ["id", "status"], filters: { id: siparisId } })
      if (o && o.status !== "canceled") {
        await cancelOrderWorkflow(container).run({ input: { order_id: siparisId, no_notification: true } })
        rapor.iptal_edilen_havale.push({ siparis_id: siparisId, referans: d.reference })
        await izle({ tur: "havale_suresi_doldu", anahtar: d.reference, saglayici: "havale", sepet_id: sepetId, siparis_id: siparisId, tutar: Number(d.amount), durum: "tamamlandi", aciklama: "Ödeme gelmedi; sipariş iptal edildi, stok serbest." })
        logger.warn(`[mutabakat] Süresi dolan havale siparişi iptal edildi: ${siparisId}`)
      }
    }
  }
}
