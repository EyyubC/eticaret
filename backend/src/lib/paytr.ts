import { MedusaError } from "@medusajs/framework/utils"
import crypto from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import path from "node:path"

// PayTR Sanal POS iFrame API (https://dev.paytr.com/iframe-api).
// Mağaza bilgileri (Mağaza No, Mağaza Parola, Mağaza Gizli Anahtar) gizli bilgidir: Git'e, veritabanına ya da
// ortam dosyasına değil, sunucudaki private/paytr-ayarlari.json dosyasına (yalnız sunucu kullanıcısı okuyabilir)
// yazılır. Mağaza sahibi bunları panelden (Ayarlar > Ödeme) girer. Üçü birden girilmeden site deneme ödemesiyle çalışır.
//
// Akış: müşteri "Kartla öde" → sunucu PayTR'den token alır (get-token) → vitrin PayTR ödeme formunu iframe'de açar →
// PayTR sonucu Bildirim URL'sine (POST /hooks/paytr) bildirir → sunucu imzayı doğrular, PayTR'ye ödemeyi yeniden sorar
// (durum-sorgu) ve siparişi kurar. İade: /odeme/iade.

export const PAYTR_SAGLAYICI = "pp_paytr_paytr"
export const DENEME_SAGLAYICI = "pp_iyzico-sim_iyzico-sim"

export type PaytrAyarlari = {
  merchant_id: string | null
  merchant_key: string | null
  merchant_salt: string | null
  test_modu: boolean // true: PayTR test işlemi (karttan para çekilmez). Canlıya geçince panelden kapatılır.
}

const BOS: PaytrAyarlari = { merchant_id: null, merchant_key: null, merchant_salt: null, test_modu: true }
const dosya = () => path.resolve(process.env.PAYTR_AYAR_DOSYASI || "private/paytr-ayarlari.json")
export const paytrAdresi = () => (process.env.PAYTR_API_URL || "https://www.paytr.com").replace(/\/+$/, "")

export async function paytrAyarOku(): Promise<PaytrAyarlari> {
  try {
    const j = JSON.parse(await readFile(dosya(), "utf8"))
    const m = (k: string) => (typeof j?.[k] === "string" && j[k] ? j[k] : null)
    return { merchant_id: m("merchant_id"), merchant_key: m("merchant_key"), merchant_salt: m("merchant_salt"), test_modu: j?.test_modu !== false }
  } catch {
    return { ...BOS }
  }
}

// Üç bilgi birden varsa gerçek PayTR ödemesi açılır; yoksa deneme ödemesi sürer.
export const paytrHazir = (a: PaytrAyarlari) => Boolean(a.merchant_id && a.merchant_key && a.merchant_salt)

// g: { merchant_id?, merchant_key?, merchant_salt?, test_modu?, sil? }
// Parola ve gizli anahtar boş/verilmemişse eskisi korunur (panel bunları geri göstermez). sil: true hepsini kaldırır.
export async function paytrAyarYaz(g: Record<string, unknown>): Promise<PaytrAyarlari> {
  const yeni: PaytrAyarlari = g.sil === true ? { ...BOS } : await paytrAyarOku()
  const metin = (v: unknown) => (v === null || v === undefined ? "" : String(v)).replace(/\s+/g, "")

  const no = metin(g.merchant_id)
  if (no) {
    if (!/^\d{3,12}$/.test(no)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Mağaza No yalnız rakamlardan oluşur. PayTR Mağaza Paneli > Bilgi sayfasından kopyala.")
    yeni.merchant_id = no
  }
  for (const [k, ad] of [["merchant_key", "Mağaza Parola"], ["merchant_salt", "Mağaza Gizli Anahtar"]] as const) {
    const s = metin(g[k])
    if (!s) continue
    if (!/^[A-Za-z0-9]{8,64}$/.test(s)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${ad} harf ve rakamlardan oluşur. PayTR Mağaza Paneli > Bilgi sayfasından eksiksiz kopyala.`)
    yeni[k] = s
  }
  if (typeof g.test_modu === "boolean") yeni.test_modu = g.test_modu

  const d = dosya()
  await mkdir(path.dirname(d), { recursive: true })
  const gecici = `${d}.${process.pid}.tmp`
  await writeFile(gecici, JSON.stringify(yeni, null, 2), { encoding: "utf8", mode: 0o600 })
  await rename(gecici, d)
  return yeni
}

// PayTR panelindeki "Bildirim URL" alanına yazılacak adres.
export const bildirimAdresi = () => `${(process.env.BACKEND_URL || "http://127.0.0.1:9000").replace(/\/+$/, "")}/hooks/paytr`
const vitrinAdresi = () => (process.env.VITRIN_URL || "http://127.0.0.1:3000").replace(/\/+$/, "")

// Panelde gösterilen hâli: parola ve gizli anahtarın kendisi asla geri gönderilmez, yalnız son 4 karakteri.
export const paytrOzeti = (a: PaytrAyarlari) => ({
  bagli: paytrHazir(a),
  merchant_id: a.merchant_id,
  parola_sonu: a.merchant_key ? a.merchant_key.slice(-4) : null,
  gizli_anahtar_sonu: a.merchant_salt ? a.merchant_salt.slice(-4) : null,
  test_modu: a.test_modu,
  bildirim_url: bildirimAdresi(),
})

export const imza = (key: string, metin: string) => crypto.createHmac("sha256", key).update(metin).digest("base64")

function esit(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

// Sipariş no (merchant_oid): yalnız harf/rakam, en çok 64 karakter. Ödeme oturumunun kimliğini taşır ki
// bildirim gelince hangi sepete ait olduğu bulunsun: "payses_01J…" → "payses01J…" + her denemede farklı ek.
export function siparisNoUret(oturumId: string) {
  const govde = oturumId.replace(/[^A-Za-z0-9]/g, "")
  return `${govde}x${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}`.slice(0, 64)
}
export function oturumIdCoz(merchantOid: unknown): string | null {
  const m = /^payses([0-9A-Z]{26})/.exec(String(merchantOid ?? ""))
  return m ? `payses_${m[1]}` : null
}

export const kurus = (tl: unknown) => Math.round(Number(tl) * 100)
export const tlMetni = (tl: unknown) => (kurus(tl) / 100).toFixed(2)
// Medusa tutarları sayı ya da BigNumber gelebilir.
export function sayi(v: any): number {
  if (v && typeof v === "object") {
    if (typeof v.numeric === "number") return v.numeric
    if (v.value !== undefined) return Number(v.value) // ham BigNumber: { value: "100", precision }
    if (typeof v.toNumber === "function") return v.toNumber()
    return Number(v.valueOf())
  }
  return Number(v)
}

async function paytrPost(yol: string, alanlar: Record<string, string>) {
  const r = await fetch(`${paytrAdresi()}${yol}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(alanlar).toString(),
    signal: AbortSignal.timeout(20_000),
  })
  const metin = await r.text()
  let j: any
  try { j = JSON.parse(metin) } catch { throw new Error(`PayTR beklenmeyen yanıt verdi (HTTP ${r.status})`) }
  return j as Record<string, any>
}

function hazirOl(a: PaytrAyarlari) {
  if (!paytrHazir(a)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "PayTR mağaza bilgileri girilmemiş")
  return a as { merchant_id: string; merchant_key: string; merchant_salt: string; test_modu: boolean }
}

// Ödeme oturumu açılırken sunucunun sepetten hazırladığı müşteri bilgisi (vitrin bunu gönderemez, middleware doldurur).
export type PaytrMusteri = {
  user_ip: string; email: string; user_name: string; user_address: string; user_phone: string
  sepet: [string, string, number][]
}

export async function tokenAl(a0: PaytrAyarlari, g: { merchant_oid: string; tutar_tl: number; musteri: PaytrMusteri }) {
  const a = hazirOl(a0)
  const m = g.musteri
  const alan = {
    merchant_id: a.merchant_id,
    user_ip: m.user_ip,
    merchant_oid: g.merchant_oid,
    email: m.email,
    payment_amount: String(kurus(g.tutar_tl)),
    user_basket: Buffer.from(JSON.stringify(m.sepet)).toString("base64"),
    no_installment: "0",
    max_installment: "0",
    currency: "TL",
    test_mode: a.test_modu ? "1" : "0",
  }
  const paytr_token = imza(a.merchant_key,
    alan.merchant_id + alan.user_ip + alan.merchant_oid + alan.email + alan.payment_amount + alan.user_basket +
    alan.no_installment + alan.max_installment + alan.currency + alan.test_mode + a.merchant_salt)
  const j = await paytrPost("/odeme/api/get-token", {
    ...alan, paytr_token,
    user_name: m.user_name.slice(0, 60),
    user_address: m.user_address.slice(0, 400),
    user_phone: m.user_phone.slice(0, 20),
    merchant_ok_url: `${vitrinAdresi()}/odeme-sonuc?durum=tamam`,
    merchant_fail_url: `${vitrinAdresi()}/odeme-sonuc?durum=hata`,
    timeout_limit: "30",
    debug_on: a.test_modu ? "1" : "0",
    lang: "tr",
  })
  if (j.status !== "success" || !j.token) {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `PayTR ödeme formunu açmadı: ${String(j.reason ?? j.err_msg ?? "bilinmeyen hata").slice(0, 200)}`)
  }
  return String(j.token)
}

// Bildirimin gerçekten PayTR'den geldiğini doğrular (hash = merchant_oid + salt + status + total_amount).
export function bildirimDogrula(a: PaytrAyarlari, b: Record<string, unknown>) {
  if (!paytrHazir(a)) return false
  const beklenen = imza(a.merchant_key!, `${b.merchant_oid ?? ""}${a.merchant_salt}${b.status ?? ""}${b.total_amount ?? ""}`)
  return typeof b.hash === "string" && esit(beklenen, b.hash)
}

// Ödeme durumu sorgusu. odendi: başarılı ödeme var; iade_tl: yapılmış iadelerin toplamı.
export async function durumSorgu(a0: PaytrAyarlari, merchant_oid: string) {
  const a = hazirOl(a0)
  const j = await paytrPost("/odeme/durum-sorgu", {
    merchant_id: a.merchant_id, merchant_oid,
    paytr_token: imza(a.merchant_key, a.merchant_id + merchant_oid + a.merchant_salt),
  })
  if (j.status !== "success") return { odendi: false, tutar_tl: 0, iade_tl: 0, hata: String(j.err_msg ?? j.reason ?? "") }
  const iadeler: any[] = Array.isArray(j.returns) ? j.returns : []
  const iade_tl = iadeler.reduce((s, r) => s + Number(r?.return_amount ?? r?.amount ?? 0), 0)
  return { odendi: true, tutar_tl: Number(j.payment_amount), iade_tl, test: String(j.test_mode) === "1" }
}

// Kısmi ya da tam iade. Tutar TL (ör. 10.50).
export async function iadeEt(a0: PaytrAyarlari, merchant_oid: string, tutar_tl: number, referans?: string) {
  const a = hazirOl(a0)
  const return_amount = tlMetni(tutar_tl)
  const j = await paytrPost("/odeme/iade", {
    merchant_id: a.merchant_id, merchant_oid, return_amount,
    paytr_token: imza(a.merchant_key, a.merchant_id + merchant_oid + return_amount + a.merchant_salt),
    ...(referans ? { reference_no: referans.replace(/[^A-Za-z0-9]/g, "").slice(0, 64) } : {}),
  })
  if (j.status !== "success") {
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `PayTR iadeyi yapmadı: ${String(j.err_msg ?? j.reason ?? j.status).slice(0, 200)}`)
  }
  return j
}

// Sepetten PayTR'nin istediği müşteri bilgisini çıkarır. Müşterinin IP'si Caddy'nin eklediği X-Forwarded-For'dan.
export function musteriBilgisi(cart: any, ip: string): PaytrMusteri {
  const a = cart?.shipping_address ?? {}
  const sepet: [string, string, number][] = (cart?.items ?? []).map((i: any) => {
    const adet = Number(i.quantity) || 1
    const birim = sayi(i.total ?? i.unit_price * adet) / adet
    const ad = [i.product_title ?? i.title, i.variant_title ? `No ${i.variant_title}` : ""].filter(Boolean).join(" ")
    return [String(ad || "Ürün").slice(0, 100), tlMetni(birim), adet]
  })
  const kargo = sayi(cart?.shipping_total ?? 0)
  if (kargo > 0) sepet.push(["Kargo", tlMetni(kargo), 1])
  return {
    user_ip: ip,
    email: String(cart?.email ?? "").trim(),
    user_name: [a.first_name, a.last_name].filter(Boolean).join(" ").trim() || "Müşteri",
    user_address: [a.address_1, a.address_2, a.city, a.province].filter(Boolean).join(", ") || "-",
    user_phone: String(a.phone ?? "").replace(/[^\d+]/g, "") || "0",
    sepet: sepet.length ? sepet : [["Sipariş", tlMetni(sayi(cart?.total ?? 0)), 1]],
  }
}

export function istemciIp(headers: Record<string, unknown>, yedek?: string) {
  const xff = String(headers["x-forwarded-for"] ?? "").split(",")[0].trim()
  const ip = (xff || yedek || "").replace(/^::ffff:/, "")
  return ip || "127.0.0.1"
}
