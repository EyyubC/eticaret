// Bildirim işlenirken sunucu yeniden başlarsa sipariş kaybolur mu? (T-CL-002 S6)
// Kullanım: node scripts/yeniden-baslatma.mjs            (bellek içi kuyruk)
//           REDIS_URL=redis://localhost:6379 node scripts/yeniden-baslatma.mjs   (kalıcı kuyruk)
// Önce: npm run seed ve node sim/sim-banka.js. Medusa'yı bu betik başlatır ve durdurur; mutabakat çalıştırılmaz.
import { spawn } from "node:child_process"
import fs from "node:fs"
const B = "http://127.0.0.1:9000", SIM = "http://127.0.0.1:9500"
const { publishable_key: K, region_id } = JSON.parse(fs.readFileSync(".yerel.json"))
const h = { "x-publishable-api-key": K, "content-type": "application/json" }
const bekle = (ms) => new Promise((r) => setTimeout(r, ms))
const post = async (u, b = {}, hh = h) => (await fetch(u, { method: "POST", headers: hh, body: JSON.stringify(b) })).json()
const get = async (u) => (await fetch(u, { headers: h })).json()
let medusa
const baslat = async () => {
  medusa = spawn("npx", ["medusa", "start", "--host", "127.0.0.1"], { env: { ...process.env, MEDUSA_DISABLE_TELEMETRY: "true" }, stdio: ["ignore", fs.openSync("/tmp/yeniden-baslatma.log", "a"), fs.openSync("/tmp/yeniden-baslatma.log", "a")], detached: true })
  for (let i = 0; i < 90; i++) { try { if ((await fetch(B + "/health")).ok) return } catch {} await bekle(1000) }
  throw new Error("Medusa açılmadı")
}
const durdur = async () => { try { process.kill(-medusa.pid, "SIGKILL") } catch {} ; await bekle(2000) }

await baslat()
const kat = await get(B + "/store/katalog?handle=blok-siyah")
const v = kat.urunler[0].varyantlar.find((x) => x.stok > 1)
const adres = { first_name: "Deneme", last_name: "Müşteri", address_1: "Deneme Mah. Test Sok. No:1 D:2", city: "Kadıköy", province: "İstanbul", country_code: "tr", postal_code: "34710", phone: "05550000001" }
const { cart } = await post(B + "/store/carts", { region_id, email: "deneme1@ornek.test", shipping_address: adres })
await post(`${B}/store/carts/${cart.id}/line-items`, { variant_id: v.id, quantity: 1 })
const { shipping_options } = await get(`${B}/store/shipping-options?cart_id=${cart.id}`)
await post(`${B}/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id })
const { payment_collection } = await post(B + "/store/payment-collections", { cart_id: cart.id })
const pc = await post(`${B}/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: "pp_iyzico-sim_iyzico-sim" })
const token = pc.payment_collection.payment_sessions[0].data.token
const odeme = await post(SIM + "/cf/pay", { token, webhook: 1 }, { "content-type": "application/json" })
await bekle(1000)
await durdur() // bildirim 200 aldı, işlenmeden sunucu öldü
await baslat()
await bekle(15000)
const d = await get(`${B}/store/carts/${cart.id}/odeme-durumu`)
console.log(JSON.stringify({ kuyruk: process.env.REDIS_URL ? "redis" : "bellek", bildirim_yaniti: odeme.bildirimSonuclari, sonuc: d.durum, siparis: d.siparis?.id ?? null }))
await durdur()
process.exit(0)
