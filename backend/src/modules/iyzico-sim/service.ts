import { AbstractPaymentProvider, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput,
  CapturePaymentInput, CapturePaymentOutput, DeletePaymentInput, DeletePaymentOutput,
  GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput,
  RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types"
import { simCall, toKurus, verifySignature } from "../sim-common/client"
import { paytrAyarOku, paytrHazir } from "../../lib/paytr"

type Options = { baseUrl: string; webhookSecret: string }

// Kart ödemesi: iyzico Checkout Form akışının yerel taklidi.
// init -> müşteri 3DS ekranında öder -> bildirim (webhook) veya sunucu sorgusu (retrieve) ile sonuç.
class IyzicoSimProvider extends AbstractPaymentProvider<Options> {
  static identifier = "iyzico-sim"
  protected options_: Options

  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options)
    this.options_ = options
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const sessionId = (input.data as any)?.session_id ?? input.context?.idempotency_key
    const r = await simCall(this.options_.baseUrl, "/cf/init", {
      conversationId: sessionId,
      paidPrice: String(input.amount),
      currency: input.currency_code.toUpperCase(),
    })
    return {
      id: r.token,
      status: PaymentSessionStatus.PENDING,
      data: { token: r.token, paymentPageUrl: r.paymentPageUrl, session_id: sessionId, amount: String(input.amount) },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const data = input.data as any
    // PayTR açıldıktan sonra deneme bankasındaki "ödeme" sipariş kuramaz.
    if (paytrHazir(await paytrAyarOku())) return { status: PaymentSessionStatus.ERROR, data: { ...data, review: "DENEME_KAPALI" } }
    const r = await simCall(this.options_.baseUrl, "/cf/retrieve", { token: data.token })
    if (r.status !== "success") return { status: PaymentSessionStatus.ERROR, data }
    if (r.paymentStatus === "INIT") return { status: PaymentSessionStatus.REQUIRES_MORE, data }
    if (r.paymentStatus !== "SUCCESS" || r.cancelled) return { status: PaymentSessionStatus.ERROR, data: { ...data, providerStatus: r.paymentStatus } }
    // Tutar kontrolü Medusa'da değil sağlayıcı modülünde yapılmalı.
    if (toKurus(r.paidPrice) !== toKurus(data.amount)) {
      return { status: PaymentSessionStatus.ERROR, data: { ...data, review: "AMOUNT_MISMATCH", paidPrice: r.paidPrice } }
    }
    // iyzico CF tek çekim satıştır: ödeme alındıysa doğrudan "captured".
    return { status: PaymentSessionStatus.CAPTURED, data: { ...data, paymentId: r.paymentId, paidAt: new Date().toISOString() } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const data = input.data as any
    if (!data?.paymentId) return { data }
    // iyzico: aynı gün iptal, sonrasında iade. Taklitte gün kontrolü paidAt üzerinden.
    const sameDay = data.paidAt && new Date(data.paidAt).toDateString() === new Date().toDateString()
    if (sameDay) await simCall(this.options_.baseUrl, "/cf/cancel", { paymentId: data.paymentId })
    else await simCall(this.options_.baseUrl, "/cf/refund", { paymentId: data.paymentId, amount: data.amount })
    return { data: { ...data, cancelledBy: sameDay ? "cancel" : "refund" } }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = input.data as any
    await simCall(this.options_.baseUrl, "/cf/refund", { paymentId: data.paymentId, amount: String(input.amount) })
    return { data }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return await this.authorizePayment(input) as GetPaymentStatusOutput
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const data = input.data as any
    const r = await simCall(this.options_.baseUrl, "/cf/retrieve", { token: data.token })
    return { data: { ...data, remote: r } }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    // Tutar değişirse yeni ödeme formu gerekir.
    return await this.initiatePayment(input as any) as UpdatePaymentOutput
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const sig = (payload.headers as any)?.["x-sim-signature"]
    if (!verifySignature(this.options_.webhookSecret, payload.rawData, sig)) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }
    const d = payload.data as any
    // Bildirimdeki duruma güvenmeyiz: sağlayıcıdan tekrar sorgularız.
    const r = await simCall(this.options_.baseUrl, "/cf/retrieve", { token: d.token })
    if (r.status === "success" && r.paymentStatus === "SUCCESS" && !r.cancelled) {
      // CF tek çekim satıştır. "successful" → Medusa önce ödemeyi kaydedip tahsil eder, sonra siparişi dener;
      // sipariş kurulamazsa (stok yok) kendi telafi adımı iade çağırır. "authorized" bu durumda iadeyi atlıyordu (S4).
      const action = process.env.SIM_CARD_WEBHOOK_ACTION === "authorized" ? PaymentActions.AUTHORIZED : PaymentActions.SUCCESSFUL
      return { action, data: { session_id: r.conversationId, amount: Number(r.paidPrice) } }
    }
    return { action: PaymentActions.FAILED, data: { session_id: d.paymentConversationId, amount: 0 } }
  }
}

export default IyzicoSimProvider
