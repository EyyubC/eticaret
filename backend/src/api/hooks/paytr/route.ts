import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules, PaymentWebhookEvents } from "@medusajs/framework/utils"
import { bildirimDogrula, oturumIdCoz, paytrAyarOku } from "../../../lib/paytr"

// POST /hooks/paytr — PayTR Bildirim URL'si (PayTR Mağaza Paneli > Destek & Kurulum > Ayarlar > Bildirim URL).
// PayTR ödeme sonucunu buraya form olarak gönderir ve düz "OK" yanıtı alana kadar dakikada bir tekrarlar.
// İmza burada doğrulanır; sipariş Medusa'nın ödeme bildirimi kuyruğunda kurulur (sağlayıcı PayTR'ye yeniden sorar).
// Aynı bildirim birkaç kez gelirse Medusa tek sipariş kurar (kilit + "zaten sipariş var" kontrolü).
export async function POST(req: MedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const b = (req.body ?? {}) as Record<string, unknown>
  if (!bildirimDogrula(await paytrAyarOku(), b)) {
    logger.warn(`[paytr] İmzası tutmayan bildirim reddedildi (${String(b.merchant_oid ?? "").slice(0, 64)})`)
    return res.status(400).type("text/plain").send("PAYTR notification failed: bad hash")
  }
  if (!oturumIdCoz(b.merchant_oid)) {
    // Bu siteden açılmamış bir ödeme (ör. PayTR panelinden link ile ödeme): tekrar gönderilmesin.
    logger.warn(`[paytr] Tanınmayan sipariş numarası: ${String(b.merchant_oid).slice(0, 64)}`)
    return res.type("text/plain").send("OK")
  }
  await req.scope.resolve(Modules.EVENT_BUS).emit(
    { name: PaymentWebhookEvents.WebhookReceived, data: { provider: "paytr_paytr", payload: { data: b, rawData: (req as any).rawBody, headers: {} } } },
    { delay: 2000, attempts: 5 },
  )
  logger.info(`[paytr] Bildirim alındı: ${String(b.merchant_oid)} ${String(b.status)}${b.status === "failed" ? ` (${String(b.failed_reason_msg ?? "").slice(0, 120)})` : ""}`)
  res.type("text/plain").send("OK")
}
