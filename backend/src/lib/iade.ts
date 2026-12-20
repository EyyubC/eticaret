import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow, refundPaymentWorkflow, updateInventoryLevelsWorkflow } from "@medusajs/medusa/core-flows"
import { asama, dhlTakipLinki } from "./panel"
import { urunleriGetir } from "./panel-urun"
import { fotograflariKaydet } from "./urun-ekle"
import { epostaGonder, vitrinUrl } from "./eposta"
import { IADE } from "../modules/iade"

// İade ve numara değişimi talebi (T-CL-016). Taslak: https://claude.ai/artifact/K1gmNR2J44fRp1MeonSXc3
// Sözleşme: collaboration/INBOX_CHATGPT.md (CL-033).
//
// - Cayma teslimattan önce de bildirilebilir. Numara değişimi teslimden sonra açılır.
// - Üye kendi siparişi için girişle, misafir sipariş no + e-postayla açar (sipariş takip sayfasıyla aynı doğrulama).
// - Para iadesi ödeme sağlayıcısından bağımsızdır: Medusa'nın ödeme iadesi akışı, siparişi ödeyen sağlayıcıya iletir.
//   Yerelde ödeme benzetimi olduğu için gerçek para hareket etmez.

export const SEBEPLER = {
  kucuk: "Küçük geldi", buyuk: "Büyük geldi", begenmedim: "Beğenmedim",
  kusurlu: "Kusurlu / hasarlı", yanlis: "Yanlış ürün geldi", diger: "Diğer",
} as const
export type Sebep = keyof typeof SEBEPLER
export type Tur = "iade" | "degisim"
export type Durum = "bekliyor" | "onaylandi" | "ulasti" | "tamamlandi" | "reddedildi"

export const YASAL_EN_AZ_GUN = 14
export const EN_COK_MUSTERI_FOTOGRAFI = 3
export const ACIKLAMA_EN_COK = 1000

export type Ayarlar = {
  sure_gun: number
  degisim_kargo: "magaza" | "musteri"
  iade_kargo: "magaza" | "musteri"
  adres: string | null // geri gönderim adresi
  gonderim_notu: string | null // ör. DHL anlaşmalı iade kodu
}
export const VARSAYILAN_AYARLAR: Ayarlar = { sure_gun: YASAL_EN_AZ_GUN, degisim_kargo: "magaza", iade_kargo: "magaza", adres: null, gonderim_notu: null }

const servis = (c: any) => c.resolve(IADE) as any
const yuvarla = (n: number) => Math.round(n * 100) / 100
export const talepNo = (no: number) => `İ-${String(no).padStart(4, "0")}`
const numaraAl = (t: unknown) => (t ? String(t).split("/").pop()!.trim() || null : null)

// Hata biçimi: 400 { type: "invalid_data", kod: "iade", message, alanlar: { alan: neden } }
export class IadeHatasi extends Error {
  constructor(message: string, public alanlar: Record<string, string> = {}) { super(message) }
}
const izinYok = (m: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, m)
const gecersiz = (m: string) => new MedusaError(MedusaError.Types.INVALID_DATA, m)

// ---- Ayarlar (mağaza kaydının metadata.iade_ayarlari alanında) ----

async function magaza(container: any) {
  const [s] = await container.resolve(Modules.STORE).listStores({}, { select: ["id", "metadata"] })
  return s
}

export async function ayarlariOku(container: any): Promise<Ayarlar> {
  const s = await magaza(container)
  return { ...VARSAYILAN_AYARLAR, ...(s?.metadata?.iade_ayarlari ?? {}), iade_kargo: "magaza" }
}

export async function ayarlariYaz(container: any, g: Partial<Record<keyof Ayarlar, unknown>>) {
  const eski = await ayarlariOku(container)
  const yeni = { ...eski }
  if (g.sure_gun !== undefined) {
    const n = Number(g.sure_gun)
    if (!Number.isInteger(n) || n < YASAL_EN_AZ_GUN || n > 365) throw gecersiz(`İade süresi ${YASAL_EN_AZ_GUN}-365 gün olmalı (yasal alt sınır ${YASAL_EN_AZ_GUN} gün)`)
    yeni.sure_gun = n
  }
  if (g.degisim_kargo !== undefined) {
    if (g.degisim_kargo !== "magaza" && g.degisim_kargo !== "musteri") throw gecersiz("Kargo ücretini ödeyen mağaza ya da müşteri olmalı")
    yeni.degisim_kargo = g.degisim_kargo
  }
  if (g.iade_kargo !== undefined && g.iade_kargo !== "magaza" && g.iade_kargo !== "musteri") {
    throw gecersiz("Kargo ücretini ödeyen mağaza ya da müşteri olmalı")
  }
  for (const a of ["adres", "gonderim_notu"] as const) {
    if (g[a] === undefined) continue
    const s = g[a] === null ? "" : String(g[a]).trim()
    if (s.length > 500) throw gecersiz("Adres ve gönderim notu en çok 500 karakter olabilir")
    yeni[a] = s || null
  }
  const s = await magaza(container)
  await container.resolve(Modules.STORE).updateStores(s.id, { metadata: { ...(s.metadata ?? {}), iade_ayarlari: yeni } })
  return yeni
}

// Kusurlu ya da yanlış ürün geldiyse geri kargo her zaman mağazadan.
export const kargoOdeyen = (t: { tur: Tur; sebep: Sebep | null }, a: Ayarlar) =>
  t.tur === "iade" || t.sebep === "kusurlu" || t.sebep === "yanlis" ? "magaza" : a.degisim_kargo

// ---- Sipariş ----

const SIPARIS_ALANLARI = [
  "id", "display_id", "status", "created_at", "email", "customer_id", "customer.has_account", "total", "item_total", "shipping_total", "metadata",
  "items.id", "items.title", "items.product_title", "items.product_handle", "items.product_id", "items.variant_id",
  "items.variant_title", "items.quantity", "items.total", "items.thumbnail",
  "shipping_address.first_name",
  "payment_collections.payments.id", "payment_collections.payments.amount", "payment_collections.payments.captured_at",
  "payment_collections.payments.canceled_at", "payment_collections.payments.refunds.amount",
]

async function siparisGetir(container: any, filtre: Record<string, unknown>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: SIPARIS_ALANLARI, filters: filtre, pagination: { take: 500, order: { created_at: "DESC" } } })
  return data as any[]
}

// Üye girişliyse kendi siparişi, değilse sipariş no + e-posta. Hangisinin yanlış olduğu söylenmez.
export async function siparisDogrula(container: any, g: { no?: unknown; eposta?: unknown }, musteriId?: string) {
  const bulunamadi = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Bu sipariş no ve e-posta ile sipariş bulunamadı")
  const no = Number(String(g.no ?? "").replace(/\D/g, ""))
  if (!no) throw bulunamadi()
  const [o] = await siparisGetir(container, { display_id: no })
  if (!o || asama(o) === "odeme_bekliyor") throw bulunamadi()
  const eposta = String(g.eposta ?? "").trim().toLowerCase()
  const kendi = (musteriId && o.customer_id === musteriId) || (eposta.includes("@") && String(o.email ?? "").toLowerCase() === eposta)
  if (!kendi) throw bulunamadi()
  return o
}

const teslimTarihi = (o: any) => (o.metadata?.panel?.teslim_tarihi as string | undefined) ?? null
const teslimdenOnce = (o: any) => ["yeni", "hazirlaniyor", "kargoda"].includes(asama(o))
const kargolanmadi = (o: any) => ["yeni", "hazirlaniyor"].includes(asama(o))
const tumKalemler = (o: any, t: any) => (o.items ?? []).length > 0 && o.items.every((i: any) =>
  (t.kalemler ?? []).some((k: any) => k.item_id === i.id && Number(k.adet) === Number(i.quantity)))
const sonGun = (o: any, a: Ayarlar) => {
  const t = teslimTarihi(o)
  return t ? new Date(+new Date(t) + a.sure_gun * 86400_000) : null
}
const birimTutar = (i: any) => yuvarla(Number(i.total) / Math.max(1, Number(i.quantity)))

// Talep reddedildiyse (talep aşamasında) ürün yeniden talep edilebilir; ürün reddinde ya da diğer durumlarda kullanılmış sayılır.
function kullanilanAdet(talepler: any[]) {
  const m = new Map<string, number>()
  for (const t of talepler) {
    if (t.durum === "reddedildi" && t.red_asamasi === "talep") continue
    for (const k of t.kalemler ?? []) m.set(k.item_id, (m.get(k.item_id) ?? 0) + Number(k.adet))
  }
  return m
}

// Müşterinin talep formunda göreceği sipariş bilgisi.
export async function siparisGorunumu(container: any, o: any, a: Ayarlar, simdi = new Date()) {
  const talepler: any[] = await servis(container).listIadeTalebis({ siparis_id: o.id }, { order: { created_at: "DESC" } })
  const son = sonGun(o, a)
  const teslim = asama(o) === "teslim"
  const kullanilan = kullanilanAdet(talepler)
  const urunIdler = [...new Set((o.items ?? []).map((i: any) => i.product_id).filter(Boolean))] as string[]
  const urunler = urunIdler.length ? await urunleriGetir(container, { id: urunIdler }) : []
  const secenek = new Map(urunler.map((u: any) => [u.id, u.numaralar]))
  return {
    siparis: {
      no: o.display_id, teslim_tarihi: teslimTarihi(o), son_gun: son?.toISOString() ?? null,
      talep_acilabilir: teslimdenOnce(o) || (teslim && !!son && simdi <= son),
      degisim_acilabilir: teslim && !!son && simdi <= son,
      neden: asama(o) === "iptal" ? "iptal" : son && simdi > son ? "sure_doldu" : null,
      kalemler: (o.items ?? []).map((i: any) => {
        const numara = numaraAl(i.variant_title)
        return {
          item_id: i.id, handle: i.product_handle ?? null, ad: i.product_title ?? i.title, numara, gorsel: i.thumbnail ?? null,
          adet: Number(i.quantity), talep_edilebilir_adet: Math.max(0, Number(i.quantity) - (kullanilan.get(i.id) ?? 0)),
          birim_tutar: birimTutar(i),
          // Değişimde seçilebilecek numaralar (aynı ürün, aynı renk).
          numaralar: ((secenek.get(i.product_id) ?? []) as any[]).filter((n) => n.numara !== numara)
            .map((n) => ({ numara: n.numara, stokta: n.acik })),
        }
      }),
    },
    talepler: talepler.map((t) => musteriGorunumu(t, a)),
  }
}

// ---- Görünümler ----

export function musteriGorunumu(t: any, a: Ayarlar) {
  return {
    id: t.id, no: talepNo(t.no), siparis_no: t.siparis_no, tur: t.tur as Tur, durum: t.durum as Durum,
    kalemler: (t.kalemler ?? []).map((k: any) => ({ ad: k.ad, handle: k.handle, gorsel: k.gorsel ?? null, numara: k.numara, adet: k.adet, yeni_numara: k.yeni_numara ?? null })),
    sebep: (t.sebep ?? null) as Sebep | null, sebep_adi: SEBEPLER[t.sebep as Sebep] ?? null, aciklama: t.aciklama ?? null,
    fotograflar: t.musteri_fotograflari ?? [],
    tarih: t.created_at, onay_tarihi: t.onay_tarihi ?? null, ulasti_tarihi: t.ulasti_tarihi ?? null, sonuc_tarihi: t.sonuc_tarihi ?? null,
    // Onaylanınca müşterinin ürünü nasıl göndereceği.
    gonderim: t.durum === "onaylandi"
      ? { kargo: "DHL", adres: a.adres, not: a.gonderim_notu, kod: talepNo(t.no), kargo_ucreti: kargoOdeyen(t, a) }
      : null,
    red: t.durum === "reddedildi" ? { asama: t.red_asamasi, sebep: t.red_sebebi } : null,
    // Mağazanın çektiği fotoğraflar yalnız ürün reddinde ve kısmi iadede (kanıt olarak) müşteriye gösterilir.
    magaza_fotograflari: (t.durum === "reddedildi" && t.red_asamasi === "urun") || t.kismi_sebep ? t.magaza_fotograflari ?? [] : [],
    iade_tutari: t.iade_tutari !== null && t.iade_tutari !== undefined ? Number(t.iade_tutari) : null,
    kismi_sebep: t.kismi_sebep ?? null,
    kargo: t.takip_no ? { firma: "DHL", takip_no: t.takip_no, link: dhlTakipLinki(t.takip_no) } : null,
  }
}

export function panelOzeti(t: any) {
  return {
    id: t.id, no: talepNo(t.no), siparis_id: t.siparis_id, siparis_no: t.siparis_no, tur: t.tur, durum: t.durum,
    ad: t.ad, eposta: t.eposta, tarih: t.created_at, sebep: t.sebep ?? null, sebep_adi: SEBEPLER[t.sebep as Sebep] ?? null,
    kalemler: (t.kalemler ?? []).map((k: any) => ({ ad: k.ad, handle: k.handle, gorsel: k.gorsel ?? null, numara: k.numara, adet: k.adet, yeni_numara: k.yeni_numara ?? null, birim_tutar: k.birim_tutar })),
    toplam: yuvarla((t.kalemler ?? []).reduce((s: number, k: any) => s + k.birim_tutar * k.adet, 0)),
  }
}

// Ödenen ve iade edilmiş tutarlar (ödeme sağlayıcısının kayıtlarından).
function odemeler(o: any) {
  const p = (o.payment_collections ?? []).flatMap((c: any) => c?.payments ?? []).filter((x: any) => x?.captured_at && !x?.canceled_at)
  return p.map((x: any) => ({
    id: x.id as string, tutar: Number(x.amount),
    iade: (x.refunds ?? []).reduce((s: number, r: any) => s + Number(r.amount), 0),
  }))
}

export async function panelDetayi(container: any, t: any) {
  const [o] = await siparisGetir(container, { id: t.siparis_id })
  const a = await ayarlariOku(container)
  const od = o ? odemeler(o) : []
  const odenen = yuvarla(od.reduce((s: number, x: any) => s + x.tutar, 0))
  const iadeEdilen = yuvarla(od.reduce((s: number, x: any) => s + x.iade, 0))
  // Önerilen tutar: ürünlerin ödenen tutarı; siparişteki bütün ürünler iade ediliyorsa ilk gönderim kargosu da eklenir.
  let onerilen = panelOzeti(t).toplam
  if (o && t.tur === "iade") {
    const talepler: any[] = await servis(container).listIadeTalebis({ siparis_id: o.id, tur: "iade" })
    const kullanilan = kullanilanAdet(talepler)
    const hepsi = (o.items ?? []).every((i: any) => (kullanilan.get(i.id) ?? 0) >= Number(i.quantity))
    if (hepsi) onerilen = yuvarla(onerilen + Number(o.shipping_total ?? 0))
  }
  const yeniStok = t.tur === "degisim" ? await yeniNumaraStoklari(container, t) : {}
  return {
    ...panelOzeti(t),
    kalemler: (t.kalemler ?? []).map((k: any) => ({
      ad: k.ad, handle: k.handle, gorsel: k.gorsel ?? null, numara: k.numara, adet: k.adet, birim_tutar: k.birim_tutar,
      yeni_numara: k.yeni_numara ?? null, yeni_numara_stokta: k.yeni_variant_id ? yeniStok[k.yeni_variant_id] ?? false : null,
    })),
    aciklama: t.aciklama ?? null,
    musteri_fotograflari: t.musteri_fotograflari ?? [], magaza_fotograflari: t.magaza_fotograflari ?? [],
    urun_durumu: t.urun_durumu ?? null,
    iade_tutari: t.iade_tutari !== null && t.iade_tutari !== undefined ? Number(t.iade_tutari) : null,
    kismi_sebep: t.kismi_sebep ?? null, red_asamasi: t.red_asamasi ?? null, red_sebebi: t.red_sebebi ?? null,
    takip_no: t.takip_no ?? null, takip_linki: t.takip_no ? dhlTakipLinki(t.takip_no) : null,
    onay_tarihi: t.onay_tarihi ?? null, ulasti_tarihi: t.ulasti_tarihi ?? null, sonuc_tarihi: t.sonuc_tarihi ?? null,
    siparis: o ? { no: o.display_id, asama: asama(o), teslim_tarihi: teslimTarihi(o), son_gun: sonGun(o, a)?.toISOString() ?? null } : null,
    teslimden_once: !!o && (!teslimTarihi(o) || +new Date(t.created_at) < +new Date(teslimTarihi(o)!)),
    caymada_iptal: !!o && t.tur === "iade" && tumKalemler(o, t) && (kargolanmadi(o) || asama(o) === "iptal"),
    kargo_ucreti: kargoOdeyen(t, a),
    odeme: { odenen, iade_edilen: iadeEdilen, iade_edilebilir: yuvarla(Math.max(0, odenen - iadeEdilen)), onerilen: yuvarla(Math.min(onerilen, Math.max(0, odenen - iadeEdilen))) },
  }
}

async function yeniNumaraStoklari(container: any, t: any) {
  const ids = [...new Set((t.kalemler ?? []).map((k: any) => k.product_id).filter(Boolean))] as string[]
  const urunler = ids.length ? await urunleriGetir(container, { id: ids }) : []
  const m: Record<string, boolean> = {}
  for (const u of urunler as any[]) for (const n of u.numaralar) m[n.variant_id] = n.acik
  return m
}

// ---- Müşteri: talep açma ----

type TalepGovdesi = {
  no?: unknown; eposta?: unknown; tur?: unknown; sebep?: unknown; aciklama?: unknown; fotograflar?: unknown
  kalemler?: unknown
}

export async function talepAc(container: any, g: TalepGovdesi, musteriId?: string) {
  const dogrulanan = await siparisDogrula(container, g, musteriId)
  const a = await ayarlariOku(container)
  const alanlar: Record<string, string> = {}
  const tur = g.tur === "iade" || g.tur === "degisim" ? (g.tur as Tur) : null
  if (!tur) alanlar.tur = "gecersiz"
  const sebep = typeof g.sebep === "string" && Object.prototype.hasOwnProperty.call(SEBEPLER, g.sebep) ? (g.sebep as Sebep) : null
  if (!sebep && (tur === "degisim" || (g.sebep != null && g.sebep !== ""))) alanlar.sebep = "gecersiz"
  const aciklama = g.aciklama === undefined || g.aciklama === null ? "" : String(g.aciklama).replace(/\s+/g, " ").trim()
  if (aciklama.length > ACIKLAMA_EN_COK) alanlar.aciklama = "uzun"
  if (sebep === "diger" && aciklama.length < 5) alanlar.aciklama = "zorunlu"
  const fotograflar = (g.fotograflar === undefined || g.fotograflar === null ? [] : g.fotograflar) as unknown[]
  if (!Array.isArray(fotograflar) || fotograflar.length > EN_COK_MUSTERI_FOTOGRAFI) alanlar.fotograflar = "en_cok_3"
  if (!Array.isArray(g.kalemler) || g.kalemler.length === 0) alanlar.kalemler = "zorunlu"
  if (Object.keys(alanlar).length) throw new IadeHatasi("Talep bilgilerinde eksik veya hatalı alan var", alanlar)

  const locking: any = container.resolve(Modules.LOCKING)
  const talep = await locking.execute(`panel-siparis:${dogrulanan.id}`, async () => {
    const [o] = await siparisGetir(container, { id: dogrulanan.id })
    const gorunum = await siparisGorunumu(container, o, a)
    if (!gorunum.siparis.talep_acilabilir) {
      throw new IadeHatasi("Bu sipariş için talep açılamıyor", { no: gorunum.siparis.neden ?? "uygun_degil" })
    }
    if (tur === "degisim" && !gorunum.siparis.degisim_acilabilir) {
      throw new IadeHatasi("Numara değişimi sipariş teslim edildikten sonra açılabilir", { no: "teslim_edilmedi" })
    }
    const urunIdler = [...new Set((o.items ?? []).map((i: any) => i.product_id).filter(Boolean))] as string[]
    const urunler = urunIdler.length ? await urunleriGetir(container, { id: urunIdler }) : []
    const secilen = new Set<string>()
    const kalemler = (g.kalemler as any[]).map((k, s) => {
      const i = (o.items ?? []).find((x: any) => x.id === k?.item_id)
      const gk = gorunum.siparis.kalemler.find((x: any) => x.item_id === k?.item_id)
      if (!i || !gk || secilen.has(i.id)) { alanlar[`kalemler.${s}`] = "gecersiz"; return null }
      secilen.add(i.id)
      const adet = k.adet === undefined ? 1 : Number(k.adet)
      if (!Number.isInteger(adet) || adet < 1 || adet > gk.talep_edilebilir_adet) { alanlar[`kalemler.${s}.adet`] = gk.talep_edilebilir_adet ? "gecersiz" : "talep_var"; return null }
      const kalem: Record<string, unknown> = {
        item_id: i.id, product_id: i.product_id, variant_id: i.variant_id, handle: i.product_handle ?? null,
        ad: i.product_title ?? i.title, numara: gk.numara, adet, birim_tutar: birimTutar(i), gorsel: i.thumbnail ?? null,
      }
      if (tur === "degisim") {
        const yeni = String(k.yeni_numara ?? "").trim()
        const n = ((urunler as any[]).find((u) => u.id === i.product_id)?.numaralar ?? []).find((x: any) => x.numara === yeni)
        if (!yeni || yeni === gk.numara || !n) { alanlar[`kalemler.${s}.yeni_numara`] = "gecersiz"; return null }
        if (!n.acik || n.stok < adet) { alanlar[`kalemler.${s}.yeni_numara`] = "stok_yok"; return null }
        Object.assign(kalem, { yeni_numara: yeni, yeni_variant_id: n.variant_id })
      }
      return kalem
    })
    if (Object.keys(alanlar).length) throw new IadeHatasi("Seçilen ürünlerde hata var", alanlar)
    const urls = fotograflar.length ? await fotograflariKaydet(container, fotograflar) : []
    return await servis(container).createIadeTalebis({
      siparis_id: o.id, siparis_no: Number(o.display_id), musteri_id: o.customer?.has_account ? o.customer_id : null, eposta: o.email,
      ad: o.shipping_address?.first_name ?? null, tur, sebep, aciklama: aciklama || null, kalemler,
      musteri_fotograflari: urls, durum: "bekliyor",
    })
  }, { timeout: 30 })
  await bildir(container, talep, "iade-alindi")
  return musteriGorunumu(talep, a)
}

// GET /store/hesap/iadeler — üyenin talepleri ve talep açabileceği (teslim edilmiş, süresi dolmamış) siparişleri.
export async function hesapIadeleri(container: any, musteriId: string) {
  const a = await ayarlariOku(container)
  const siparisler = await siparisGetir(container, { customer_id: musteriId })
  const simdi = new Date()
  const uygun = siparisler.filter((o) => {
    const s = sonGun(o, a)
    return teslimdenOnce(o) || (asama(o) === "teslim" && s && simdi <= s)
  })
  const talepler: any[] = await servis(container).listIadeTalebis({ musteri_id: musteriId }, { order: { created_at: "DESC" }, take: 200 })
  const gorunumler: any[] = []
  for (const o of uygun) {
    const g = await siparisGorunumu(container, o, a, simdi)
    if (g.siparis.kalemler.some((k: any) => k.talep_edilebilir_adet > 0)) gorunumler.push(g.siparis)
  }
  return { talepler: talepler.map((t) => musteriGorunumu(t, a)), siparisler: gorunumler, sure_gun: a.sure_gun }
}

// ---- Panel işlemleri ----

type PanelGovdesi = {
  islem?: unknown; sebep?: unknown; takip_no?: unknown; fotograflar?: unknown; urun_durumu?: unknown; tutar?: unknown
}

const takipNoDogrula = (v: unknown) => {
  const no = String(v ?? "").trim()
  if (!/^[A-Za-z0-9-]{6,40}$/.test(no)) throw gecersiz("DHL takip numarasını kontrol et (6-40 harf/rakam)")
  return no
}
const sebepDogrula = (v: unknown, ad = "Sebep") => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim()
  if (s.length < 5 || s.length > 1000) throw gecersiz(`${ad} 5-1000 karakter olmalı`)
  return s
}
// Panelin /admin/panel/fotograflar ile yüklediği adresler.
const fotografListesi = (v: unknown) => {
  if (v === undefined || v === null) return []
  if (!Array.isArray(v) || v.length > 12 || !v.every((u) => typeof u === "string" && /^https?:\/\/[^/\s]+\/static\/[A-Za-z0-9._-]+$/.test(u))) {
    throw gecersiz("Fotoğraflar panelden yüklenmiş olmalı (en çok 12)")
  }
  return v as string[]
}

const IZINLI: Record<string, Durum[]> = {
  onayla: ["bekliyor"], reddet: ["bekliyor"], ulasti: ["onaylandi"],
  para_iadesi: ["ulasti"], degisim_kargola: ["ulasti"], geri_gonder: ["ulasti"],
  caymada_iptal: ["bekliyor", "onaylandi"],
}

export async function kargoOncesiTamCayma(container: any, siparis: any) {
  if (!kargolanmadi(siparis)) return false
  const talepler: any[] = await servis(container).listIadeTalebis({ siparis_id: siparis.id, tur: "iade", durum: ["bekliyor", "onaylandi"] })
  return talepler.some((talep) => tumKalemler(siparis, talep))
}
async function stokDegistir(container: any, variantId: string, fark: number) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [v] } = await query.graph({ entity: "product_variant", fields: ["sku", "manage_inventory"], filters: { id: variantId } })
  if (!v?.sku || v.manage_inventory === false) return
  const inventory = container.resolve(Modules.INVENTORY)
  const [kalem] = await inventory.listInventoryItems({ sku: v.sku })
  const [l] = kalem ? await inventory.listInventoryLevels({ inventory_item_id: kalem.id }) : []
  if (!l) return
  await updateInventoryLevelsWorkflow(container).run({ input: { updates: [{
    id: l.id, location_id: l.location_id, inventory_item_id: kalem.id, stocked_quantity: Math.max(0, Number(l.stocked_quantity) + fark),
  }] } })
}

export async function panelIslem(container: any, id: string, g: PanelGovdesi, yapan?: string) {
  const islem = String(g.islem ?? "")
  if (!IZINLI[islem]) throw gecersiz("Bilinmeyen işlem")
  const locking: any = container.resolve(Modules.LOCKING)
  let eposta: Parameters<typeof bildir>[2] | null = null
  const t = await locking.execute(`iade-talep:${id}`, async () => {
    const [t] = await servis(container).listIadeTalebis({ id }, { take: 1 })
    if (!t) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Talep bulunamadı")
    if (!IZINLI[islem].includes(t.durum)) throw izinYok(`Talep "${t.durum}" durumundayken bu işlem yapılamaz`)
    const simdi = new Date()
    const g2: Record<string, unknown> = { id: t.id }
    if (islem === "caymada_iptal") {
      const iade = await locking.execute(`panel-siparis:${t.siparis_id}`, async () => {
        const [o] = await siparisGetir(container, { id: t.siparis_id })
        if (!o || t.tur !== "iade" || !tumKalemler(o, t) || (!kargolanmadi(o) && asama(o) !== "iptal")) {
          throw izinYok("Bu bildirim üzerinden siparişin tamamı iptal edilemiyor")
        }
        if (kargolanmadi(o)) {
          await cancelOrderWorkflow(container).run({ input: { order_id: o.id, no_notification: true } })
        }
        const [iptal] = await siparisGetir(container, { id: t.siparis_id })
        return yuvarla((iptal?.payment_collections ?? []).flatMap((c: any) => c.payments ?? [])
          .flatMap((p: any) => p.refunds ?? []).reduce((s: number, r: any) => s + Number(r.amount), 0))
      }, { timeout: 30 })
      Object.assign(g2, { durum: "tamamlandi", iade_tutari: iade, sonuc_tarihi: simdi })
      eposta = "iade-tamamlandi"
    } else if (islem === "onayla") {
      Object.assign(g2, { durum: "onaylandi", onay_tarihi: simdi }); eposta = "iade-onaylandi"
    } else if (islem === "reddet") {
      Object.assign(g2, { durum: "reddedildi", red_asamasi: "talep", red_sebebi: sebepDogrula(g.sebep, "Red sebebi"), sonuc_tarihi: simdi })
      eposta = "iade-reddedildi"
    } else if (islem === "ulasti") {
      const durum = g.urun_durumu === "kullanilmis" ? "kullanilmis" : g.urun_durumu === "sorunsuz" || g.urun_durumu === undefined ? "sorunsuz" : null
      if (!durum) throw gecersiz("Ürün durumu sorunsuz ya da kullanılmış olmalı")
      Object.assign(g2, { durum: "ulasti", ulasti_tarihi: simdi, urun_durumu: durum, magaza_fotograflari: fotografListesi(g.fotograflar) })
      // Sorunsuz gelen ürün yeniden satılabilir: stoğa döner.
      if (durum === "sorunsuz") for (const k of t.kalemler ?? []) if (k.variant_id) await stokDegistir(container, k.variant_id, Number(k.adet))
      eposta = "iade-ulasti"
    } else if (islem === "geri_gonder") {
      const fotolar = [...(t.magaza_fotograflari ?? []), ...fotografListesi(g.fotograflar)]
      if (!fotolar.length) throw gecersiz("İadeyi reddetmek için ürünün en az bir fotoğrafını ekle")
      if (t.urun_durumu === "sorunsuz") for (const k of t.kalemler ?? []) if (k.variant_id) await stokDegistir(container, k.variant_id, -Number(k.adet))
      Object.assign(g2, {
        durum: "reddedildi", red_asamasi: "urun", red_sebebi: sebepDogrula(g.sebep, "Red sebebi"),
        takip_no: takipNoDogrula(g.takip_no), magaza_fotograflari: fotolar, sonuc_tarihi: simdi,
      })
      eposta = "iade-reddedildi"
    } else if (islem === "degisim_kargola") {
      if (t.tur !== "degisim") throw izinYok("Bu talep numara değişimi değil")
      const takip = takipNoDogrula(g.takip_no)
      for (const k of t.kalemler ?? []) if (k.yeni_variant_id) await stokDegistir(container, k.yeni_variant_id, -Number(k.adet))
      Object.assign(g2, { durum: "tamamlandi", takip_no: takip, sonuc_tarihi: simdi }); eposta = "iade-tamamlandi"
    } else if (islem === "para_iadesi") {
      if (t.tur !== "iade") throw izinYok("Bu talep para iadesi değil, numara değişimi")
      const d = await panelDetayi(container, t)
      const tutar = yuvarla(g.tutar === undefined ? d.odeme.onerilen : Number(String(g.tutar).replace(",", ".")))
      if (!Number.isFinite(tutar) || tutar <= 0) throw gecersiz("İade tutarı 0'dan büyük olmalı")
      if (tutar > d.odeme.iade_edilebilir) throw gecersiz(`İade tutarı en çok ${d.odeme.iade_edilebilir} TL olabilir`)
      const kismi = tutar < d.odeme.onerilen
      const kismiSebep = kismi ? sebepDogrula(g.sebep, "Kısmi iade sebebi") : null
      const [o] = await siparisGetir(container, { id: t.siparis_id })
      // Ödeme sağlayıcısına iade: siparişin ödemelerinden sırayla, iade edilebilir tutar kadar.
      let kalan = tutar
      const yapilan: { payment_id: string; tutar: number }[] = []
      for (const p of odemeler(o)) {
        const pay = yuvarla(Math.min(kalan, p.tutar - p.iade))
        if (pay <= 0) continue
        await refundPaymentWorkflow(container).run({ input: {
          payment_id: p.id, amount: pay, created_by: yapan, note: `İade talebi ${talepNo(t.no)}`,
          idempotency_key: `iade:${t.id}:${p.id}`,
        } })
        yapilan.push({ payment_id: p.id, tutar: pay })
        kalan = yuvarla(kalan - pay)
        if (kalan <= 0) break
      }
      if (kalan > 0) throw gecersiz("Ödeme sağlayıcısında iade edilecek tutar bulunamadı")
      Object.assign(g2, { durum: "tamamlandi", iade_tutari: tutar, kismi_sebep: kismiSebep, odeme_iadesi: yapilan, sonuc_tarihi: simdi })
      eposta = "iade-tamamlandi"
    }
    const [yeni] = await servis(container).updateIadeTalebis([g2])
    return yeni
  }, { timeout: 60 })
  if (eposta) await bildir(container, t, eposta)
  return t
}

// ---- E-postalar ----

async function bildir(container: any, t: any, sablon: "iade-alindi" | "iade-onaylandi" | "iade-reddedildi" | "iade-ulasti" | "iade-tamamlandi") {
  const a = await ayarlariOku(container)
  const m = musteriGorunumu(t, a)
  const link = t.musteri_id ? `${vitrinUrl()}/hesap` : `${vitrinUrl()}/takip?no=${t.siparis_no}`
  await epostaGonder(container, t.eposta, sablon, {
    ad: t.ad, talep_no: m.no, siparis_no: t.siparis_no, tur: t.tur,
    urunler: m.kalemler.map((k: any) => ({ ad: k.ad, secenek: k.yeni_numara ? `${k.numara} → ${k.yeni_numara}` : k.numara, adet: k.adet })),
    gonderim: m.gonderim, red: m.red, iade_tutari: m.iade_tutari, kismi_sebep: m.kismi_sebep, kargo: m.kargo, link,
  }, `${sablon}:${t.id}`)
}
