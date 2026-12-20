import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { epostaGonder, vitrinUrl } from "../lib/eposta"
import { isGunuEkle } from "../lib/panel"
import { KARGOYA_VERILIS_IS_GUNU } from "../lib/katalog-verisi"
import type { SozlesmeOnayi } from "../lib/sozlesme"

// Sipariş oluşunca müşteriye "Siparişin alındı" e-postası. Aynı sipariş için ikinci kez gönderilmez.
export default async function siparisAlindi({ event: { data }, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [o] } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email", "created_at", "total", "metadata", "customer.has_account",
      "shipping_address.first_name", "items.title", "items.product_title", "items.variant_title", "items.quantity"],
    filters: { id: data.id },
  })
  if (!o?.email) return
  const hesapli = !!(o as any).customer?.has_account
  const onay = (o.metadata as any)?.sozlesme_onayi as SozlesmeOnayi | undefined
  await epostaGonder(container, o.email, "siparis-alindi", {
    ad: (o as any).shipping_address?.first_name ?? null,
    no: Number(o.display_id),
    urunler: ((o as any).items ?? []).map((i: any) => ({ ad: i.product_title ?? i.title, secenek: i.variant_title, adet: Number(i.quantity) })),
    toplam: Number(o.total),
    tahmini_kargo_tarihi: isGunuEkle(new Date(o.created_at as any), KARGOYA_VERILIS_IS_GUNU).toISOString(),
    link: hesapli ? `${vitrinUrl()}/hesap` : `${vitrinUrl()}/takip?no=${o.display_id}`,
    ...(onay?.kopyalar?.length ? { belgeler: {
      surum: onay.surum,
      kopyalar: onay.kopyalar,
    } } : {}),
  }, `siparis-alindi:${o.id}`)
}

export const config: SubscriberConfig = { event: "order.placed" }
