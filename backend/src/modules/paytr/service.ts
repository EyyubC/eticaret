import { AbstractPaymentProvider, MedusaError, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput,
  CapturePaymentInput, CapturePaymentOutput, DeletePaymentInput, DeletePaymentOutput,
  GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput,
  RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types"
import {
  bildirimDogrula, durumSorgu, iadeEt, kurus, oturumIdCoz, paytrAyarOku, sayi, siparisNoUret, tokenAl, type PaytrMusteri,
} from "../../lib/paytr"

// PayTR Sanal POS iFrame API sağlayıcısı. Mağaza bilgileri her çağrıda private/paytr-ayarlari.json'dan okunur:
// panelden girilince sunucuyu yeniden başlatmak gerekmez. Ayrıntı: src/lib/paytr.ts
// PayTR tek çekim satıştır: ödeme alındıysa doğrudan "captured".

// Durum sorgusu tutarı TL ("150.00") verir; bildirimdeki tutarlar kuruştur. İkisi de kabul edilir.
const tutarUyar = (gelen: unknown, beklenenTl: unknown) =>
  kurus(gelen) === kurus(beklenenTl) || Math.round(Number(gelen)) === kurus(beklenenTl)

class PaytrProvider extends AbstractPaymentProvider<Record<string, never>> {
  static identifier = "paytr"

  constructor(container: Record<string, unknown>, options: Record<string, never>) {
    super(container, options)
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const d = (input.data ?? {}) as any
    const sessionId = String(d.session_id ?? input.context?.idempotency_key ?? "")
    const musteri = d.paytr_musteri as PaytrMusteri | undefined
    // Müşteri bilgisi ödeme oturumu açılırken sunucuda sepetten doldurulur (src/api/middlewares.ts).
    if (!musteri?.email || !musteri.user_ip) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Ödeme başlatılamadı: sepet bilgisi eksik. Sayfayı yenileyip tekrar dene.")
    }
    const ayar = await paytrAyarOku()
    const tutar = sayi(input.amount)
    const merchant_oid = siparisNoUret(sessionId)
    const token = await tokenAl(ayar, { merchant_oid, tutar_tl: tutar, musteri })
    // Bu veri vitrine de döner: gizli bilgi ya da müşteri adresi konmaz.
    return {
      id: merchant_oid,
      status: PaymentSessionStatus.PENDING,
      data: {
        session_id: sessionId, merchant_oid, token, amount: String(tutar), test_modu: ayar.test_modu,
        paytr_musteri: null, // Medusa girdi verisini saklananla birleştirir; müşteri bilgisi oturumda kalmasın.
        iframe_url: `https://www.paytr.com/odeme/guvenli/${token}`,
      },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const data = (input.data ?? {}) as any
    if (!data.merchant_oid) return { status: PaymentSessionStatus.ERROR, data }
    // Bildirime ya da müşterinin dönüşüne güvenilmez: PayTR'ye yeniden sorulur.
    const r = await durumSorgu(await paytrAyarOku(), data.merchant_oid)
    if (!r.odendi) return { status: PaymentSessionStatus.REQUIRES_MORE, data }
    if (r.iade_tl > 0) return { status: PaymentSessionStatus.ERROR, data: { ...data, review: "REFUNDED" } }
    if (!tutarUyar(r.tutar_tl, data.amount)) {
      return { status: PaymentSessionStatus.ERROR, data: { ...data, review: "AMOUNT_MISMATCH", paidPrice: r.tutar_tl } }
    }
    return { status: PaymentSessionStatus.CAPTURED, data: { ...data, odendi: true, paidAt: new Date().toISOString() } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  // PayTR'de ayrı "iptal" yok: alınmış ödeme tümüyle iade edilir.
  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const data = (input.data ?? {}) as any
    if (!data.merchant_oid || !data.odendi || data.iptal_edildi) return { data }
    await iadeEt(await paytrAyarOku(), data.merchant_oid, Number(data.amount), `iptal${Date.now()}`)
    return { data: { ...data, iptal_edildi: true, cancelledBy: "refund" } }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = (input.data ?? {}) as any
    if (!data.merchant_oid) throw new MedusaError(MedusaError.Types.INVALID_DATA, "PayTR sipariş numarası bulunamadı")
    await iadeEt(await paytrAyarOku(), data.merchant_oid, sayi(input.amount), `iade${Date.now()}`)
    return { data }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return await this.authorizePayment(input) as GetPaymentStatusOutput
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const data = (input.data ?? {}) as any
    if (!data.merchant_oid) return { data }
    return { data: { ...data, remote: await durumSorgu(await paytrAyarOku(), data.merchant_oid) } }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    // Tutar değişirse yeni ödeme formu gerekir; vitrin her "Kartla öde"de yeni oturum açar.
    if ((input.data as any)?.paytr_musteri) return await this.initiatePayment(input as any) as UpdatePaymentOutput
    return { data: input.data }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  // POST /hooks/paytr (src/api/hooks/paytr/route.ts) imzayı doğrulayıp bildirimi buraya kuyruktan iletir.
  async getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const b = (payload.data ?? {}) as Record<string, any>
    if (!bildirimDogrula(await paytrAyarOku(), b)) return { action: PaymentActions.NOT_SUPPORTED }
    const session_id = oturumIdCoz(b.merchant_oid)
    if (!session_id) return { action: PaymentActions.NOT_SUPPORTED }
    if (b.status === "success") {
      // Taksitte total_amount (müşterinin ödediği) sipariş tutarını aşabilir; tahsilat sipariş tutarı kadardır.
      const kurusTutar = Number(b.payment_amount ?? b.total_amount)
      return { action: PaymentActions.SUCCESSFUL, data: { session_id, amount: kurusTutar / 100 } }
    }
    return { action: PaymentActions.FAILED, data: { session_id, amount: 0 } }
  }
}

export default PaytrProvider
