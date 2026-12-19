import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { KARGOYA_VERILIS_IS_GUNU } from "./katalog-verisi"
import { PAYTR_SAGLAYICI } from "./paytr"

// Mağaza panelinin sipariş görünümü. Sipariş aşaması Medusa siparişinin metadata alanında tutulur:
//   metadata.panel = { asama, onay_tarihi, kargo_tarihi, teslim_tarihi, takip_no }
// Medusa'nın kendi gönderim (fulfillment) akışı bu aşamada kullanılmıyor; DHL anlaşması
// API ile bağlanınca oraya taşınabilir.

export type Asama = "odeme_bekliyor" | "yeni" | "hazirlaniyor" | "kargoda" | "teslim" | "iptal"
export const SEKMELER: Asama[] = ["yeni", "hazirlaniyor", "kargoda", "teslim", "iptal"]

// DHL eCommerce Türkiye takip numarası; müşteri bu bağlantıdan izler.
export const dhlTakipLinki = (no: string) =>
  `https://www.dhl.com/tr-tr/home/tracking.html?tracking-id=${encodeURIComponent(no)}&submit=1`

export const SIPARIS_ALANLARI = [
  "id", "display_id", "status", "created_at", "email", "total", "item_total", "shipping_total", "metadata", "currency_code",
  "items.id", "items.title", "items.product_title", "items.product_handle", "items.variant_title", "items.variant_sku",
  "items.quantity", "items.unit_price", "items.total", "items.thumbnail",
  "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone",
  "shipping_address.address_1", "shipping_address.address_2", "shipping_address.city",
  "shipping_address.province", "shipping_address.postal_code",
  "payment_collections.payments.id", "payment_collections.payments.captured_at", "payment_collections.payments.canceled_at",
  "payment_collections.payments.provider_id", "payment_collections.payments.data", "payment_collections.payments.refunds.amount",
]

// Deneme siparişi (T-CL-026): gerçek para alınmamış sipariş. Yalnız test modu kapalı PayTR ile ödenmiş sipariş
// gerçektir; deneme bankası, sistem sağlayıcısı ve PayTR test modu denemedir. Raporlar ve panel satış toplamları
// varsayılan olarak denemeleri saymaz.
const odemeler = (o: any) => (o.payment_collections ?? []).flatMap((c: any) => c?.payments ?? []).filter(Boolean)
export function denemeSiparisi(o: any): boolean {
  return !odemeler(o).some((p: any) => p.captured_at && !p.canceled_at && p.provider_id === PAYTR_SAGLAYICI && p.data?.test_modu === false)
}
// Siparişe yapılmış iadelerin toplamı (TL): panelden kısmi/tam iade ve iptal iadeleri.
export const iadeTutari = (o: any) =>
  Math.round(odemeler(o).flatMap((p: any) => p.refunds ?? []).reduce((t: number, r: any) => t + Number(r?.amount ?? 0), 0) * 100) / 100

export function asama(o: any): Asama {
  if (o.status === "canceled") return "iptal"
  const p = o.metadata?.panel?.asama as Asama | undefined
  if (p) return p
  const odendi = (o.payment_collections ?? []).some((c: any) =>
    (c?.payments ?? []).some((x: any) => x?.captured_at && !x?.canceled_at))
  return odendi ? "yeni" : "odeme_bekliyor"
}

// Hafta sonunu atlayarak iş günü ekler (resmî tatiller şimdilik hesaba katılmaz).
export function isGunuEkle(t: Date, gun: number) {
  const d = new Date(t)
  let kalan = gun
  while (kalan > 0) {
    d.setUTCDate(d.getUTCDate() + 1)
    const g = new Date(d.getTime() + 3 * 3600_000).getUTCDay() // Türkiye saati
    if (g !== 0 && g !== 6) kalan--
  }
  return d
}

export function siparisOzeti(o: any, simdi = new Date()) {
  const a = asama(o)
  const panel = o.metadata?.panel ?? {}
  const sonKargo = isGunuEkle(new Date(o.created_at), KARGOYA_VERILIS_IS_GUNU)
  const adres = o.shipping_address ?? {}
  const kalanSaat = (sonKargo.getTime() - simdi.getTime()) / 3600_000
  return {
    id: o.id, no: o.display_id, asama: a, tarih: o.created_at,
    musteri: [adres.first_name, adres.last_name].filter(Boolean).join(" ") || o.email,
    sehir: adres.province || adres.city || null,
    toplam: Number(o.total),
    iade_tutari: iadeTutari(o), deneme: denemeSiparisi(o),
    urunler: (o.items ?? []).map((i: any) => ({
      ad: i.product_title ?? i.title, secenek: i.variant_title, sku: i.variant_sku, adet: Number(i.quantity),
      birim_fiyat: Number(i.unit_price), handle: i.product_handle ?? null, gorsel: i.thumbnail ?? null,
    })),
    takip_no: panel.takip_no ?? null,
    son_kargo_tarihi: sonKargo.toISOString(),
    gecikiyor: (a === "yeni" || a === "hazirlaniyor") && kalanSaat < 24,
  }
}

export function siparisDetayi(o: any) {
  const adres = o.shipping_address ?? {}
  const panel = o.metadata?.panel ?? {}
  return {
    ...siparisOzeti(o),
    eposta: o.email,
    ara_toplam: Number(o.item_total), kargo: Number(o.shipping_total),
    adres: {
      ad: [adres.first_name, adres.last_name].filter(Boolean).join(" "), telefon: adres.phone ?? null,
      satir: [adres.address_1, adres.address_2].filter(Boolean).join(" "),
      ilce: adres.city ?? null, il: adres.province ?? null, posta_kodu: adres.postal_code ?? null,
    },
    gecmis: {
      onay: panel.onay_tarihi ?? null, kargo: panel.kargo_tarihi ?? null,
      teslim: panel.teslim_tarihi ?? null, iptal: panel.iptal_tarihi ?? null,
    },
    takip_linki: panel.takip_no ? dhlTakipLinki(panel.takip_no) : null,
    // Müşterinin ödeme adımında onayladığı sözleşmeler (T-CL-026). Bu kayıttan önceki siparişlerde null.
    sozlesme_onayi: o.metadata?.sozlesme_onayi
      ? { surum: o.metadata.sozlesme_onayi.surum, zaman: o.metadata.sozlesme_onayi.zaman, belgeler: o.metadata.sozlesme_onayi.belgeler ?? [] }
      : null,
  }
}

export async function siparisleriGetir(container: any, filtre: Record<string, unknown> = {}, en_cok = 500) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order", fields: SIPARIS_ALANLARI, filters: filtre,
    pagination: { take: en_cok, order: { created_at: "DESC" } },
  })
  return data as any[]
}
