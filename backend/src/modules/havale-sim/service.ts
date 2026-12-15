import { AbstractPaymentProvider, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput,
  CapturePaymentInput, CapturePaymentOutput, DeletePaymentInput, DeletePaymentOutput,
  GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput,
  RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types"
import { simCall, toKurus, verifySignature } from "../sim-common/client"

type Options = { baseUrl: string; webhookSecret: string; deadlineMinutes?: number }

// Otomatik havale/EFT: sipariş "ödeme bekleniyor" (pending_authorization) olarak oluşur,
// doğru referans ve tam tutarla gelen transfer bildirimiyle ödeme bir kez onaylanır.
class HavaleSimProvider extends AbstractPaymentProvider<Options> {
  static identifier = "havale-sim"
  protected options_: Options

  constructor(container: Record<string, unknown>, options: Options) {
    super(container, options)
    this.options_ = options
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const sessionId = (input.data as any)?.session_id ?? input.context?.idempotency_key
    const deadline = new Date(Date.now() + (this.options_.deadlineMinutes ?? 24 * 60) * 60_000).toISOString()
    const r = await simCall(this.options_.baseUrl, "/havale/init", { conversationId: sessionId, amount: String(input.amount), deadline })
    return {
      id: r.reference,
      status: PaymentSessionStatus.PENDING,
      data: { session_id: sessionId, reference: r.reference, iban: r.iban, receiver: r.receiver, amount: String(input.amount), deadline, pageUrl: r.pageUrl },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const data = input.data as any
    const r = await simCall(this.options_.baseUrl, "/havale/retrieve", { reference: data.reference })
    const transfers: any[] = r.transfers ?? []
    const inTime = transfers.filter((t) => new Date(t.at) <= new Date(data.deadline))
    const exact = inTime.find((t) => toKurus(t.amount) === toKurus(data.amount))
    if (exact) {
      return { status: PaymentSessionStatus.CAPTURED, data: { ...data, transferId: exact.id, paidAt: exact.at } }
    }
    // Eşleşmeyen veya süresi geçmiş transferler sevk başlatmaz; incelemeye işaretlenir.
    const review = transfers.length
      ? transfers.map((t) => ({ id: t.id, amount: t.amount, at: t.at, reason: new Date(t.at) > new Date(data.deadline) ? "LATE" : "AMOUNT_MISMATCH" }))
      : undefined
    return { status: PaymentSessionStatus.PENDING_AUTHORIZATION, data: { ...data, ...(review ? { review } : {}) } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const data = input.data as any
    if (data?.transferId) await simCall(this.options_.baseUrl, "/havale/refund", { reference: data.reference, amount: data.amount })
    return { data: { ...data, cancelled: true } }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = input.data as any
    await simCall(this.options_.baseUrl, "/havale/refund", { reference: data.reference, amount: String(input.amount) })
    return { data }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return await this.authorizePayment(input) as GetPaymentStatusOutput
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const data = input.data as any
    return { data: { ...data, remote: await simCall(this.options_.baseUrl, "/havale/retrieve", { reference: data.reference }) } }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return await this.initiatePayment(input as any) as UpdatePaymentOutput
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async getWebhookActionAndData(payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const sig = (payload.headers as any)?.["x-sim-signature"]
    if (!verifySignature(this.options_.webhookSecret, payload.rawData, sig)) return { action: PaymentActions.NOT_SUPPORTED }
    const d = payload.data as any
    if (!d.conversationId) return { action: PaymentActions.NOT_SUPPORTED }
    return { action: PaymentActions.AUTHORIZED, data: { session_id: d.conversationId, amount: 0 } }
  }
}

export default HavaleSimProvider
