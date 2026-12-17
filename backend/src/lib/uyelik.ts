import { createHmac, timingSafeEqual } from "node:crypto"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { asama, dhlTakipLinki, isGunuEkle, siparisleriGetir } from "./panel"
import { KARGOYA_VERILIS_IS_GUNU } from "./katalog-verisi"
import { epostaGonder, vitrinUrl } from "./eposta"

// Üyelik (Hesabım). Giriş/çıkış ve şifre Medusa'nın kendi auth modülüyle yapılır.
// Burada: e-posta doğrulama bağlantısı, misafir siparişlerinin hesaba bağlanması ve Hesabım sipariş listesi.
//
// Doğrulama durumu müşteri kaydının metadata alanında tutulur:
//   metadata.eposta_dogrulama = { eposta, tarih }   (e-posta sonradan değişirse doğrulama geçersiz sayılır)
//   metadata.kvkk = { onay_tarihi, metin_surumu }

export const KVKK_METIN_SURUMU = "taslak-2026-12"
export const DOGRULAMA_GECERLILIK_SAAT = 72
export const TEKRAR_GONDERIM_SANIYE = 60

export const normalEposta = (e: unknown) => String(e ?? "").trim().toLowerCase()
export const EPOSTA_DESENI = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function gizli(container: any) {
  const ayar = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  return String(ayar?.projectConfig?.http?.jwtSecret || "yalnizca-yerel")
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url")
const imza = (s: string, veri: string) => createHmac("sha256", s).update("uyelik-dogrula:" + veri).digest()

// Doğrulama anahtarı: { müşteri, e-posta, son geçerlilik } + HMAC imzası. Veritabanında saklanmaz.
export function dogrulamaAnahtari(container: any, musteriId: string, eposta: string, simdi = Date.now()) {
  const govde = b64(JSON.stringify({ m: musteriId, e: normalEposta(eposta), x: simdi + DOGRULAMA_GECERLILIK_SAAT * 3600_000 }))
  return `${govde}.${b64(imza(gizli(container), govde))}`
}

export function dogrulamaAnahtariCoz(container: any, anahtar: unknown, simdi = Date.now()) {
  const [govde, im] = String(anahtar ?? "").split(".")
  const gecersiz = () => new MedusaError(MedusaError.Types.INVALID_DATA, "Onay bağlantısı geçersiz ya da süresi dolmuş. Hesabım sayfasından yeni bağlantı iste.")
  if (!govde || !im) throw gecersiz()
  const beklenen = imza(gizli(container), govde)
  const gelen = Buffer.from(im, "base64url")
  if (gelen.length !== beklenen.length || !timingSafeEqual(gelen, beklenen)) throw gecersiz()
  let v: { m?: string; e?: string; x?: number }
  try { v = JSON.parse(Buffer.from(govde, "base64url").toString("utf8")) } catch { throw gecersiz() }
  if (!v.m || !v.e || !v.x || v.x < simdi) throw gecersiz()
  return { musteriId: v.m, eposta: v.e }
}

export const dogrulandiMi = (m: any) =>
  !!m?.metadata?.eposta_dogrulama?.tarih && normalEposta(m.metadata.eposta_dogrulama.eposta) === normalEposta(m.email)

export async function hesapMusterisi(container: any, musteriId: string | undefined) {
  if (!musteriId) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Giriş yapmalısın")
  const [m] = await (container.resolve(Modules.CUSTOMER) as any).listCustomers({ id: musteriId, has_account: true }, { take: 1 })
  if (!m) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Hesap bulunamadı, yeniden giriş yap")
  return m
}

export async function dogrulamaGonder(container: any, m: any) {
  const link = `${vitrinUrl()}/hesap/dogrula?anahtar=${encodeURIComponent(dogrulamaAnahtari(container, m.id, m.email))}`
  const gonderildi = await epostaGonder(container, m.email, "uyelik-dogrula", { ad: m.first_name, link })
  if (gonderildi) {
    await (container.resolve(Modules.CUSTOMER) as any).updateCustomers(m.id, {
      metadata: { ...(m.metadata ?? {}), dogrulama_gonderim: new Date().toISOString() },
    })
  }
  return gonderildi
}

// Aynı e-postayla verilmiş, başka (misafir) müşteriye ait siparişler. Yalnız doğrulanmış hesap için kullanılır.
async function misafirSiparisleri(container: any, m: any) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const epostalar = [...new Set([m.email, normalEposta(m.email)])]
  const { data } = await query.graph({ entity: "order", fields: ["id", "email", "customer_id"], filters: { email: epostalar } })
  return (data as any[]).filter((o) => o.customer_id !== m.id && normalEposta(o.email) === normalEposta(m.email))
}

export async function bagliOlmayanSiparisSayisi(container: any, m: any) {
  return dogrulandiMi(m) ? (await misafirSiparisleri(container, m)).length : 0
}

// E-posta sahipliği doğrulandıysa o e-postayla verilmiş misafir siparişlerini hesaba bağlar.
export async function misafirSiparisleriniBagla(container: any, m: any) {
  if (!dogrulandiMi(m)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Önce e-posta adresini onayla")
  const bulunan = await misafirSiparisleri(container, m)
  if (bulunan.length) {
    await (container.resolve(Modules.ORDER) as any).updateOrders(bulunan.map((o) => ({ id: o.id, customer_id: m.id })))
  }
  return bulunan.length
}

export async function epostaDogrula(container: any, anahtar: unknown) {
  const { musteriId, eposta } = dogrulamaAnahtariCoz(container, anahtar)
  const musteri = container.resolve(Modules.CUSTOMER) as any
  const [m] = await musteri.listCustomers({ id: musteriId, has_account: true }, { take: 1 })
  if (!m || normalEposta(m.email) !== eposta) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Onay bağlantısı bu hesaba ait değil. Hesabım sayfasından yeni bağlantı iste.")
  }
  let guncel = m
  if (!dogrulandiMi(m)) {
    ;[guncel] = await musteri.updateCustomers({ id: m.id }, {
      metadata: { ...(m.metadata ?? {}), eposta_dogrulama: { eposta, tarih: new Date().toISOString() } },
    })
    guncel ??= { ...m, metadata: { ...(m.metadata ?? {}), eposta_dogrulama: { eposta, tarih: new Date().toISOString() } } }
  }
  const baglanan = await misafirSiparisleriniBagla(container, guncel)
  return { musteri: guncel, baglanan }
}

export function hesapOzeti(m: any, bekleyen = 0) {
  return {
    id: m.id, ad: m.first_name ?? "", soyad: m.last_name ?? "", eposta: m.email, telefon: m.phone ?? null,
    eposta_dogrulandi: dogrulandiMi(m),
    dogrulama_gonderim: m.metadata?.dogrulama_gonderim ?? null,
    bagli_olmayan_siparis: bekleyen,
    uyelik_tarihi: m.created_at,
  }
}

// Hesabım → Siparişlerim. Biçim /store/siparis-takip yanıtıyla aynı (her sipariş için bir öğe).
export function hesapSiparisi(o: any) {
  const panel = o.metadata?.panel ?? {}
  return {
    no: o.display_id, asama: asama(o), tarih: o.created_at, toplam: Number(o.total),
    urunler: (o.items ?? []).map((i: any) => ({
      ad: i.product_title ?? i.title, secenek: i.variant_title, adet: Number(i.quantity),
      handle: i.product_handle ?? null, gorsel: i.thumbnail ?? null,
    })),
    tahmini_kargo_tarihi: isGunuEkle(new Date(o.created_at), KARGOYA_VERILIS_IS_GUNU).toISOString(),
    kargo: panel.takip_no ? { firma: "DHL", takip_no: panel.takip_no, link: dhlTakipLinki(panel.takip_no), tarih: panel.kargo_tarihi ?? null } : null,
  }
}

export async function hesapSiparisleri(container: any, musteriId: string) {
  const liste = await siparisleriGetir(container, { customer_id: musteriId })
  return liste.filter((o) => asama(o) !== "odeme_bekliyor").map(hesapSiparisi)
}
