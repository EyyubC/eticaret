import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { katalogKur, KurulumSonucu } from "../../src/lib/katalog-kur"
import { TEST_STOK, type Kart } from "../../src/lib/katalog-verisi"

export type Ortam = KurulumSonucu & { h: { headers: Record<string, string> } }

export async function ortamKur(container: any, kartlar?: Kart[]): Promise<Ortam> {
  const k = await katalogKur(container, kartlar, TEST_STOK)
  return { ...k, h: { headers: { "x-publishable-api-key": k.publishable_key } } }
}

export async function varyant(container: any, sku: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [v] } = await query.graph({ entity: "product_variant", fields: ["id", "sku", "product_id"], filters: { sku } })
  if (!v) throw new Error(`varyant yok: ${sku}`)
  return v as { id: string; sku: string; product_id: string }
}

// Stok seviyesini doğrudan ayarlar (ör. Trendyol'da satış olmuş gibi).
export async function stokAyarla(container: any, sku: string, adet: number) {
  const inventory = container.resolve(Modules.INVENTORY)
  const [item] = await inventory.listInventoryItems({ sku })
  const [level] = await inventory.listInventoryLevels({ inventory_item_id: item.id })
  await inventory.updateInventoryLevels([{ inventory_item_id: item.id, location_id: level.location_id, stocked_quantity: adet }])
}

export async function stok(container: any, sku: string) {
  const inventory = container.resolve(Modules.INVENTORY)
  const [item] = await inventory.listInventoryItems({ sku })
  const [level] = await inventory.listInventoryLevels({ inventory_item_id: item.id })
  return { stok: Number(level.stocked_quantity), rezerve: Number(level.reserved_quantity) }
}

// Sentetik müşteri: sunucu doğrulamasından geçen ama gerçek kişiye ait olmayan deneme bilgisi.
export const DENEME_MUSTERI = {
  ad: "Deneme", soyad: "Müşteri", telefon: "0555 000 00 01", eposta: "deneme1@ornek.test",
  il: "İstanbul", ilce: "Kadıköy", acik_adres: "Deneme Mah. Test Sok. No:1 D:2", posta_kodu: "34710",
}

// Üyeliksiz sepet: bölge açılır, müşteri bilgisi ödeme formundaki gibi /musteri ile yazılır.
export async function sepetAc(api: any, o: Ortam, musteri: Record<string, string> = DENEME_MUSTERI) {
  const { data } = await api.post("/store/carts", { region_id: o.region_id }, o.h)
  await api.post(`/store/carts/${data.cart.id}/musteri`, musteri, o.h)
  return data.cart
}

export async function ekle(api: any, o: Ortam, cartId: string, variantId: string, quantity = 1) {
  return (await api.post(`/store/carts/${cartId}/line-items`, { variant_id: variantId, quantity }, o.h)).data.cart
}

// Kargo seç, test ödeme sağlayıcısıyla ödeme oturumu aç ve tamamla.
// Ödeme adımındaki onay kutusu (T-CL-026): ödeme oturumu bu kayıt olmadan açılmaz.
export const sozlesmeOnayla = (api: any, o: Ortam, cartId: string) =>
  api.post(`/store/carts/${cartId}/sozlesme-onayi`, { belgeler: ["on-bilgilendirme", "mesafeli-satis"] }, o.h)

export async function tamamla(api: any, o: Ortam, cartId: string) {
  const { data: { shipping_options } } = await api.get(`/store/shipping-options?cart_id=${cartId}`, o.h)
  await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: shipping_options[0].id }, o.h)
  await sozlesmeOnayla(api, o, cartId)
  const { data: { payment_collection } } = await api.post(`/store/payment-collections`, { cart_id: cartId }, o.h)
  await api.post(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, o.h)
  return (await api.post(`/store/carts/${cartId}/complete`, {}, o.h)).data
}

export const hata = async (p: Promise<any>) => {
  try { await p; return null } catch (e: any) { return { status: e.response?.status, data: e.response?.data } }
}

export const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Sepeti kargo seçilmiş ve ödeme oturumu açılmış hale getirir. Dönen `oturum.data` müşteriye gösterilecek bilgiyi taşır.
export async function odemeyeHazirla(api: any, o: Ortam, cartId: string, provider: string) {
  const { data: { shipping_options } } = await api.get(`/store/shipping-options?cart_id=${cartId}`, o.h)
  await api.post(`/store/carts/${cartId}/shipping-methods`, { option_id: shipping_options[0].id }, o.h)
  await sozlesmeOnayla(api, o, cartId)
  const { data: { payment_collection } } = await api.post(`/store/payment-collections`, { cart_id: cartId }, o.h)
  const { data } = await api.post(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: provider }, o.h)
  return data.payment_collection.payment_sessions.find((s: any) => s.provider_id === provider)
}

export async function siparisler(container: any, cartId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: cartId } })
  return data.map((x: any) => x.order_id)
}

export async function siparis(container: any, id: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [o] } = await query.graph({ entity: "order", fields: ["id", "status", "payment_status", "total", "payment_collections.payments.id", "payment_collections.payments.captures.id"], filters: { id } })
  return o
}

// Bildirim Medusa'da kuyruktan ~5 sn gecikmeyle işlenir; koşul sağlanana kadar bekler.
export async function bekleyin<T>(fn: () => Promise<T>, kosul: (x: T) => boolean, ms = 15000) {
  const son = Date.now() + ms
  let x = await fn()
  while (!kosul(x) && Date.now() < son) { await bekle(500); x = await fn() }
  return x
}
