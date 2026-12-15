// Çalışan yerel backend'den vitrin için örnek yanıtlar üretir: node scripts/ornekler.mjs
// Önce: npm run seed (boş veritabanı), npm run sim ve npm start. Sepet ve sipariş oluşturur; yalnız yerel test verisi.
import fs from "node:fs"
const B = "http://127.0.0.1:9000"
const { publishable_key: K, region_id } = JSON.parse(fs.readFileSync(".yerel.json"))
const h = { "x-publishable-api-key": K, "content-type": "application/json" }
const get = async (p) => (await fetch(B + p, { headers: h })).json()
const post = async (p, b = {}) => { const r = await fetch(B + p, { method: "POST", headers: h, body: JSON.stringify(b) }); const j = await r.json(); return r.ok ? j : { http_status: r.status, ...j } }
const out = {}
const kaydet = (ad, veri) => { out[ad] = veri }

const liste = await get("/store/katalog?secki=ofis&numara=38&stokta=1")
kaydet("GET /store/katalog?secki=ofis&numara=38&stokta=1 (ilk kart tam, diğerleri kısaltıldı)", { ...liste, urunler: liste.urunler.map((u, i) => i === 0 ? u : { ...u, varyantlar: `(${u.varyantlar.length} varyant)` }) })
kaydet("GET /store/katalog?handle=kalp-siyah", await get("/store/katalog?handle=kalp-siyah"))
const tum = await get("/store/katalog")
fs.mkdirSync("ornekler", { recursive: true })
fs.writeFileSync("ornekler/katalog-tam.json", JSON.stringify(tum, null, 2) + "\n") // kısaltılmamış 9 kart
const v = (sku) => tum.urunler.flatMap((u) => u.varyantlar).find((x) => x.sku === sku).id

const adres = { first_name: "Deneme", last_name: "Müşteri", address_1: "Örnek Mah. 1", city: "İstanbul", country_code: "tr", postal_code: "34000", phone: "05000000000" }
const { cart } = await post("/store/carts", { region_id, email: "misafir@ornek.test", shipping_address: adres })
await post(`/store/carts/${cart.id}/line-items`, { variant_id: v("BLK-SYH-39"), quantity: 1 })
await post(`/store/carts/${cart.id}/line-items`, { variant_id: v("BLK-SYH-39"), quantity: 1 })
await post(`/store/carts/${cart.id}/line-items`, { variant_id: v("KLP-KRM-37"), quantity: 1 })
const { shipping_options } = await get(`/store/shipping-options?cart_id=${cart.id}`)
kaydet("GET /store/shipping-options?cart_id=…", { shipping_options: shipping_options.map((s) => ({ id: s.id, name: s.name, amount: s.amount, price_type: s.price_type })) })
const sepet = await post(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id })
const c = sepet.cart
kaydet("POST /store/carts/:id/shipping-methods (sade alanlar)", {
  cart: { id: c.id, currency_code: c.currency_code, email: c.email, item_total: c.item_total, shipping_total: c.shipping_total, tax_total: c.tax_total, total: c.total,
    items: c.items.map((i) => ({ id: i.id, variant_id: i.variant_id, variant_sku: i.variant_sku, title: i.title, subtitle: i.subtitle, thumbnail: i.thumbnail, quantity: i.quantity, unit_price: i.unit_price, total: i.total, is_tax_inclusive: i.is_tax_inclusive })),
    shipping_methods: c.shipping_methods.map((m) => ({ name: m.name, amount: m.amount, total: m.total })) },
})
kaydet("POST /store/carts/:id/line-items (tükenmiş numara)", await post(`/store/carts/${cart.id}/line-items`, { variant_id: v("BLK-KRM-35"), quantity: 1 }))
kaydet("POST /store/carts/:id/line-items (son çifte 2 adet)", await post(`/store/carts/${cart.id}/line-items`, { variant_id: v("KLP-SYH-38"), quantity: 2 }))
kaydet("POST /store/carts/:id/kontrol", await post(`/store/carts/${cart.id}/kontrol`))

// Hemen al: ayrı sepet, asıl sepet id'si korunur
const { cart: hizli } = await post("/store/carts", { region_id, email: "misafir@ornek.test", shipping_address: adres })
await post(`/store/carts/${hizli.id}/line-items`, { variant_id: v("TKM-ANT-38"), quantity: 1 })
await post(`/store/carts/${hizli.id}/shipping-methods`, { option_id: shipping_options[0].id })
const { payment_collection } = await post("/store/payment-collections", { cart_id: hizli.id })
await post(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: "pp_system_default" })
const tam = await post(`/store/carts/${hizli.id}/complete`)
kaydet("POST /store/carts/:id/complete (Hemen al, test ödemesi)", { type: tam.type, order: { id: tam.order.id, display_id: tam.order.display_id, status: tam.order.status, payment_status: tam.order.payment_status, fulfillment_status: tam.order.fulfillment_status, total: tam.order.total, items: tam.order.items.map((i) => ({ variant_sku: i.variant_sku, quantity: i.quantity, unit_price: i.unit_price })) } })
const asil = await get(`/store/carts/${cart.id}`)

// Ödeme: kart ve havale benzetimi, dönüş/takip sayfası için durum ucu
const SIM = "http://127.0.0.1:9500"
const simPost = async (p, b) => (await fetch(SIM + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).json()
async function odemeSepeti(sku, provider) {
  const { cart: s } = await post("/store/carts", { region_id, email: "misafir@ornek.test", shipping_address: adres })
  await post(`/store/carts/${s.id}/line-items`, { variant_id: v(sku), quantity: 1 })
  await post(`/store/carts/${s.id}/shipping-methods`, { option_id: shipping_options[0].id })
  const { payment_collection: pc } = await post("/store/payment-collections", { cart_id: s.id })
  const r = await post(`/store/payment-collections/${pc.id}/payment-sessions`, { provider_id: provider })
  return { id: s.id, oturum: r.payment_collection.payment_sessions.find((x) => x.provider_id === provider) }
}
const kart = await odemeSepeti("SVR-KHV-37", "pp_iyzico-sim_iyzico-sim")
kaydet("POST /store/payment-collections/:id/payment-sessions (kart)", { provider_id: kart.oturum.provider_id, status: kart.oturum.status, data: kart.oturum.data })
kaydet("GET /store/carts/:id/odeme-durumu (kart, ödeme öncesi)", await get(`/store/carts/${kart.id}/odeme-durumu`))
await simPost("/cf/pay", { token: kart.oturum.data.token, webhook: 1 })
await new Promise((r) => setTimeout(r, 8000)) // bildirim kuyruktan işlenir
kaydet("GET /store/carts/:id/odeme-durumu (kart, ödendi)", await get(`/store/carts/${kart.id}/odeme-durumu`))
const hav = await odemeSepeti("TKM-GMS-37", "pp_havale-sim_havale-sim")
kaydet("POST /store/payment-collections/:id/payment-sessions (havale)", { provider_id: hav.oturum.provider_id, status: hav.oturum.status, data: hav.oturum.data })
const havTam = await post(`/store/carts/${hav.id}/complete`)
kaydet("POST /store/carts/:id/complete (havale: sipariş ödeme beklerken oluşur)", { type: havTam.type, order: { id: havTam.order?.id, status: havTam.order?.status, total: havTam.order?.total } })
kaydet("GET /store/carts/:id/odeme-durumu (havale bekleniyor)", await get(`/store/carts/${hav.id}/odeme-durumu`))
kaydet("GET /store/carts/:asil_id (Hemen al sonrası)", { completed_at: asil.cart.completed_at, satir_sayisi: asil.cart.items.length, total: asil.cart.total })

fs.writeFileSync("ornekler/api-yanitlari.json", JSON.stringify(out, null, 2) + "\n")
console.log(Object.keys(out).join("\n"))
