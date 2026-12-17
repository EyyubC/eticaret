import { MedusaError } from "@medusajs/framework/utils"
import { createPriceListsWorkflow, deletePriceListsWorkflow } from "@medusajs/medusa/core-flows"
import { KAMPANYA } from "../modules/kampanya"
import { urunleriGetir } from "./panel-urun"
import { slug } from "./katalog-oku"

// Kampanya sistemi (T-CL-011).
// - Normal fiyat = varyantın taban fiyatı (açılışta Trendyol fiyatı). Kampanya fiyatı Medusa'da "sale" türü
//   fiyat listesidir; starts_at/ends_at ile Medusa kendisi açar ve kapatır, zamanlanmış iş gerekmez.
// - Her ürün toplu indirimi alır; panelde "elle fiyat" girilen ürün o fiyatı alır.
// - `numaralar` verilirse indirim yalnız o numaralara uygulanır (boş/yok = bütün numaralar).
// - Aynı ürün aynı anda iki kampanyadaysa Medusa en düşük fiyatı uygular; panel uyarır.
// - Üstü çizili fiyat son 30 günün en düşük fiyatı olmalı: panel normal fiyat geçmişine ve geçmiş
//   kampanyalara bakıp uyarır (engellemez, çünkü Trendyol fiyatını sunucu bilemez).

const GUN = 24 * 3600_000
export const OTUZ_GUN = 30 * GUN

export type KampanyaUrunGirdisi = { product_id: string; elle_fiyat?: number | null; numaralar?: string[] | null }
export type KampanyaGirdisi = {
  ad?: string; adres?: string; aciklama?: string | null
  baslangic?: string; bitis?: string
  indirim_turu?: "yuzde" | "tl"; indirim_degeri?: number
  urunler?: KampanyaUrunGirdisi[]
  serit?: boolean; geri_sayim?: boolean; rozet?: boolean
}
export type Durum = "planlandi" | "yayinda" | "bitti"

const servis = (c: any) => c.resolve(KAMPANYA) as any
const hataVer = (m: string) => { throw new MedusaError(MedusaError.Types.INVALID_DATA, m) }
const tamTl = (n: number) => Math.round(n)

export function durum(k: { baslangic: Date | string; bitis: Date | string }, simdi = new Date()): Durum {
  if (simdi < new Date(k.baslangic)) return "planlandi"
  if (simdi < new Date(k.bitis)) return "yayinda"
  return "bitti"
}

export function kampanyaFiyati(normal: number, turu: "yuzde" | "tl", deger: number, elle?: number | null) {
  if (elle != null) return tamTl(elle)
  return tamTl(turu === "yuzde" ? normal * (100 - deger) / 100 : normal - deger)
}

export const oran = (normal: number, fiyat: number) => normal > 0 ? Math.round((1 - fiyat / normal) * 100) : 0

type UrunBilgi = { id: string; ad: string; handle: string; gorsel: string | null; normal: number | null; yayinda: boolean; varyantlar: { id: string; numara: string }[] }

async function urunBilgileri(container: any): Promise<Map<string, UrunBilgi>> {
  const urunler = await urunleriGetir(container)
  return new Map(urunler.map((u: any) => [u.id, {
    id: u.id, ad: u.ad, handle: u.handle, gorsel: u.gorsel ?? null, normal: u.fiyat, yayinda: u.yayinda,
    varyantlar: u.numaralar.map((n: any) => ({ id: n.variant_id, numara: String(n.numara) })),
  }]))
}

// Girdiyi denetler ve kayda hazır hale getirir. `onceki` varsa eksik alanlar ondan alınır.
function hazirla(g: KampanyaGirdisi, urunler: Map<string, UrunBilgi>, onceki?: any) {
  const ad = (g.ad ?? onceki?.ad ?? "").trim()
  if (ad.length < 2 || ad.length > 60) hataVer("Kampanya adı 2-60 karakter olmalı")
  const adres = slug(g.adres ?? onceki?.adres ?? ad)
  if (!adres) hataVer("Kampanya adresi geçersiz")
  const aciklama = (g.aciklama === undefined ? onceki?.aciklama ?? null : g.aciklama)?.toString().trim().slice(0, 200) || null
  const baslangic = new Date(g.baslangic ?? onceki?.baslangic)
  const bitis = new Date(g.bitis ?? onceki?.bitis)
  if (isNaN(+baslangic) || isNaN(+bitis)) hataVer("Başlangıç ve bitiş tarihini seç")
  if (bitis <= baslangic) hataVer("Bitiş, başlangıçtan sonra olmalı")
  if (bitis <= new Date()) hataVer("Bitiş tarihi geçmiş olamaz")
  const indirim_turu = g.indirim_turu ?? onceki?.indirim_turu ?? "yuzde"
  if (indirim_turu !== "yuzde" && indirim_turu !== "tl") hataVer("İndirim türü yüzde ya da TL olmalı")
  const indirim_degeri = Number(g.indirim_degeri ?? onceki?.indirim_degeri)
  if (!Number.isFinite(indirim_degeri) || indirim_degeri <= 0) hataVer("İndirim miktarını yaz")
  if (indirim_turu === "yuzde" && indirim_degeri > 90) hataVer("Yüzde indirim en çok %90 olabilir")
  const liste: KampanyaUrunGirdisi[] = g.urunler ?? onceki?.urunler ?? []
  if (!liste.length) hataVer("En az bir ürün seç")
  const gorulen = new Set<string>()
  const secili = liste.map((x) => {
    const u = urunler.get(x.product_id)
    if (!u) hataVer("Seçilen ürünlerden biri bulunamadı")
    if (gorulen.has(u!.id)) hataVer(`${u!.ad} iki kez seçilmiş`)
    gorulen.add(u!.id)
    if (u!.normal == null) hataVer(`${u!.ad} ürününün normal fiyatı yok`)
    const elle = x.elle_fiyat == null || (x.elle_fiyat as any) === "" ? null : Number(x.elle_fiyat)
    if (elle != null && (!Number.isFinite(elle) || elle < 1)) hataVer(`${u!.ad} için kampanya fiyatı geçersiz`)
    const fiyat = kampanyaFiyati(u!.normal!, indirim_turu, indirim_degeri, elle)
    if (fiyat < 1) hataVer(`${u!.ad} için indirim, fiyattan büyük`)
    if (fiyat >= u!.normal!) hataVer(`${u!.ad} için kampanya fiyatı normal fiyattan (${u!.normal} TL) düşük olmalı`)
    // Numaraya özel: seçili numaralar ürünün numaraları içinde olmalı; hepsi seçiliyse kısıt tutulmaz.
    const tum = u!.varyantlar.map((v) => v.numara)
    let numaralar: string[] | null = Array.isArray(x.numaralar) ? [...new Set(x.numaralar.map(String))] : null
    if (numaralar) {
      if (!numaralar.length) hataVer(`${u!.ad} için en az bir numara seç`)
      const yok = numaralar.find((n) => !tum.includes(n))
      if (yok) hataVer(`${u!.ad} ürününde ${yok} numara yok`)
      numaralar = numaralar.length === tum.length ? null : numaralar.sort((a, b) => Number(a) - Number(b))
    }
    return { product_id: u!.id, elle_fiyat: elle, numaralar }
  })
  return {
    ad, adres, aciklama, baslangic, bitis, indirim_turu, indirim_degeri, urunler: secili,
    serit: g.serit ?? onceki?.serit ?? true, geri_sayim: g.geri_sayim ?? onceki?.geri_sayim ?? true, rozet: g.rozet ?? onceki?.rozet ?? true,
  }
}

// Kampanyanın Medusa fiyat listesini (yeniden) kurar. Bitmiş kampanyanın listesi olmaz.
async function fiyatListesiKur(container: any, k: any, urunler: Map<string, UrunBilgi>) {
  if (k.price_list_id) {
    await deletePriceListsWorkflow(container).run({ input: { ids: [k.price_list_id] } })
  }
  if (new Date(k.bitis) <= new Date()) return null
  const prices = (k.urunler as KampanyaUrunGirdisi[]).flatMap((x) => {
    const u = urunler.get(x.product_id)
    if (!u || u.normal == null) return []
    const amount = kampanyaFiyati(u.normal, k.indirim_turu, Number(k.indirim_degeri), x.elle_fiyat)
    if (amount < 1 || amount >= u.normal) return []
    return u.varyantlar.filter((v) => !x.numaralar?.length || x.numaralar.includes(v.numara))
      .map((v) => ({ variant_id: v.id, amount, currency_code: "try" }))
  })
  if (!prices.length) return null
  const { result: [pl] } = await createPriceListsWorkflow(container).run({ input: { price_lists_data: [{
    title: `Kampanya: ${k.ad}`, description: k.id ?? k.adres,
    status: "active" as any, // tür varsayılan olarak "sale"
    starts_at: new Date(k.baslangic).toISOString(), ends_at: new Date(k.bitis).toISOString(),
    prices,
  }] } })
  return pl.id as string
}

async function adresBos(container: any, adres: string, haric?: string) {
  const [var_] = await servis(container).listKampanyas({ adres })
  return !var_ || var_.id === haric
}

export async function kampanyaOlustur(container: any, g: KampanyaGirdisi) {
  const urunler = await urunBilgileri(container)
  const veri = hazirla(g, urunler)
  if (!(await adresBos(container, veri.adres))) hataVer("Bu adla bir kampanya zaten var, başka bir ad ya da adres seç")
  const k = await servis(container).createKampanyas({ ...veri, price_list_id: null })
  const price_list_id = await fiyatListesiKur(container, k, urunler)
  await servis(container).updateKampanyas({ id: k.id, price_list_id })
  return kampanyaGetir(container, k.id)
}

export async function kampanyaGuncelle(container: any, id: string, g: KampanyaGirdisi) {
  const onceki = await bul(container, id)
  if (durum(onceki) === "bitti") hataVer("Biten kampanya değiştirilemez; yeni kampanya aç")
  const urunler = await urunBilgileri(container)
  const veri = hazirla(g, urunler, onceki)
  if (!(await adresBos(container, veri.adres, id))) hataVer("Bu adla bir kampanya zaten var, başka bir ad ya da adres seç")
  const k = await servis(container).updateKampanyas({ id, ...veri })
  const price_list_id = await fiyatListesiKur(container, { ...k, price_list_id: onceki.price_list_id }, urunler)
  await servis(container).updateKampanyas({ id, price_list_id })
  return kampanyaGetir(container, id)
}

// "Şimdi bitir": fiyat listesi silinir, fiyatlar hemen normale döner; kayıt geçmiş için kalır.
export async function kampanyaBitir(container: any, id: string) {
  const k = await bul(container, id)
  if (durum(k) === "bitti") return kampanyaGetir(container, id)
  if (k.price_list_id) await deletePriceListsWorkflow(container).run({ input: { ids: [k.price_list_id] } })
  const simdi = new Date()
  await servis(container).updateKampanyas({ id, bitis: simdi, price_list_id: null,
    ...(new Date(k.baslangic) > simdi ? { baslangic: simdi } : {}) })
  return kampanyaGetir(container, id)
}

export async function kampanyaSil(container: any, id: string) {
  const k = await bul(container, id)
  if (durum(k) !== "planlandi") hataVer("Yalnız başlamamış kampanya silinir; yayındakini \"Şimdi bitir\" ile kapat")
  if (k.price_list_id) await deletePriceListsWorkflow(container).run({ input: { ids: [k.price_list_id] } })
  await servis(container).deleteKampanyas(id)
}

async function bul(container: any, id: string) {
  const [k] = await servis(container).listKampanyas({ id })
  if (!k) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Kampanya bulunamadı")
  return k
}

// Normal fiyat değişince geçmişe yazılır ve bu ürünü içeren bitmemiş kampanyaların fiyatı yeniden hesaplanır
// (yüzde indirimi yeni normal fiyattan; elle fiyat aynı kalır ama normalin altında değilse uygulanmaz).
export async function normalFiyatDegisti(container: any, product_id: string, fiyat: number, onceki: number | null) {
  const s = servis(container)
  const gecmis = await s.listNormalFiyats({ product_id }, { take: 1 })
  // İlk değişiklikte eski fiyat da geçmişe girer: o ana kadar uygulanan fiyat odur.
  if (!gecmis.length && onceki != null) await s.createNormalFiyats({ product_id, fiyat: onceki, tarih: new Date(0) })
  await s.createNormalFiyats({ product_id, fiyat, tarih: new Date() })
  const kampanyalar = (await s.listKampanyas({})).filter((k: any) =>
    durum(k) !== "bitti" && (k.urunler as KampanyaUrunGirdisi[]).some((x) => x.product_id === product_id))
  if (!kampanyalar.length) return
  const urunler = await urunBilgileri(container)
  for (const k of kampanyalar) {
    const price_list_id = await fiyatListesiKur(container, k, urunler)
    await s.updateKampanyas({ id: k.id, price_list_id })
  }
}

// Ürün başına son 30 günde uygulanan en düşük fiyat (normal fiyat geçmişi + diğer kampanyalar).
export async function sonOtuzGunEnDusuk(container: any, urunler: Map<string, UrunBilgi>, haric?: string, simdi = new Date()) {
  const s = servis(container)
  const pencere = new Date(simdi.getTime() - OTUZ_GUN)
  const enDusuk = new Map<string, number>()
  const yaz = (id: string, f: number) => { if (!enDusuk.has(id) || f < enDusuk.get(id)!) enDusuk.set(id, f) }
  for (const u of urunler.values()) if (u.normal != null) yaz(u.id, u.normal)
  const gecmis = await s.listNormalFiyats({ product_id: [...urunler.keys()] }, { order: { tarih: "ASC" } })
  const urunGecmisi = new Map<string, any[]>()
  for (const g of gecmis) urunGecmisi.set(g.product_id, [...(urunGecmisi.get(g.product_id) ?? []), g])
  for (const [id, liste] of urunGecmisi) {
    // Pencere içindeki kayıtlar ve pencere başında geçerli olan son kayıt.
    const once = liste.filter((g) => new Date(g.tarih) <= pencere).pop()
    for (const g of [once, ...liste.filter((g) => new Date(g.tarih) > pencere && new Date(g.tarih) <= simdi)]) {
      if (g) yaz(id, Number(g.fiyat))
    }
  }
  for (const k of await s.listKampanyas({})) {
    if (k.id === haric) continue
    if (new Date(k.baslangic) > simdi || new Date(k.bitis) <= pencere) continue
    for (const x of k.urunler as KampanyaUrunGirdisi[]) {
      const u = urunler.get(x.product_id)
      if (!u || u.normal == null) continue
      // Geçmiş kampanyanın o günkü normal fiyatı bilinmiyorsa bugünkü normalle hesaplanır (elle fiyat kesindir).
      yaz(u.id, kampanyaFiyati(u.normal, k.indirim_turu, Number(k.indirim_degeri), x.elle_fiyat))
    }
  }
  return enDusuk
}

function urunSatiri(u: UrunBilgi, k: any, x: KampanyaUrunGirdisi, enDusuk?: number) {
  const fiyat = kampanyaFiyati(u.normal ?? 0, k.indirim_turu, Number(k.indirim_degeri), x.elle_fiyat)
  return {
    product_id: u.id, ad: u.ad, handle: u.handle, yayinda: u.yayinda,
    normal: u.normal, elle_fiyat: x.elle_fiyat ?? null, kampanya_fiyati: fiyat, oran: oran(u.normal ?? 0, fiyat),
    numaralar: x.numaralar?.length ? x.numaralar : null,
    ...(enDusuk !== undefined ? { en_dusuk_30: enDusuk, otuz_gun_uyarisi: u.normal != null && u.normal > enDusuk } : {}),
  }
}

export function kampanyaOzeti(k: any, urunler: Map<string, UrunBilgi>, simdi = new Date()) {
  const satirlar = (k.urunler as KampanyaUrunGirdisi[]).map((x) => urunler.get(x.product_id)).filter(Boolean) as UrunBilgi[]
  const oranlar = (k.urunler as KampanyaUrunGirdisi[]).flatMap((x) => {
    const u = urunler.get(x.product_id)
    return u?.normal != null ? [oran(u.normal, kampanyaFiyati(u.normal, k.indirim_turu, Number(k.indirim_degeri), x.elle_fiyat))] : []
  })
  return {
    id: k.id, ad: k.ad, adres: k.adres, aciklama: k.aciklama,
    baslangic: new Date(k.baslangic).toISOString(), bitis: new Date(k.bitis).toISOString(), durum: durum(k, simdi),
    indirim_turu: k.indirim_turu, indirim_degeri: Number(k.indirim_degeri),
    en_yuksek_oran: oranlar.length ? Math.max(...oranlar) : 0,
    urun_sayisi: satirlar.length, serit: k.serit, geri_sayim: k.geri_sayim, rozet: k.rozet,
  }
}

export async function kampanyaListesi(container: any) {
  const urunler = await urunBilgileri(container)
  const liste = await servis(container).listKampanyas({}, { order: { baslangic: "DESC" } })
  return liste.map((k: any) => kampanyaOzeti(k, urunler))
}

export async function kampanyaGetir(container: any, id: string) {
  const k = await bul(container, id)
  const urunler = await urunBilgileri(container)
  const enDusuk = await sonOtuzGunEnDusuk(container, urunler, id)
  const digerleri = (await servis(container).listKampanyas({})).filter((x: any) =>
    x.id !== id && durum(x) !== "bitti" && new Date(x.baslangic) < new Date(k.bitis) && new Date(k.baslangic) < new Date(x.bitis))
  return {
    ...kampanyaOzeti(k, urunler),
    urunler: (k.urunler as KampanyaUrunGirdisi[]).flatMap((x) => {
      const u = urunler.get(x.product_id)
      if (!u) return []
      const cakisan = digerleri.filter((d: any) => (d.urunler as KampanyaUrunGirdisi[]).some((y) => y.product_id === u.id)).map((d: any) => d.ad)
      return [{ ...urunSatiri(u, k, x, enDusuk.get(u.id)), diger_kampanyalar: cakisan }]
    }),
  }
}

// Panelin form ekranı için: her ürünün normal fiyatı ve son 30 günün en düşük fiyatı.
export async function formUrunleri(container: any, haric?: string) {
  const urunler = await urunBilgileri(container)
  const enDusuk = await sonOtuzGunEnDusuk(container, urunler, haric)
  return [...urunler.values()].map((u) => ({
    product_id: u.id, ad: u.ad, handle: u.handle, gorsel: u.gorsel, yayinda: u.yayinda, normal: u.normal, en_dusuk_30: enDusuk.get(u.id) ?? u.normal,
    numaralar: u.varyantlar.map((v) => v.numara),
  }))
}

// Vitrin: yayındaki kampanyalar ve ürün → kampanya eşlemesi (aynı üründe birden çoksa en düşük fiyatlısı).
export async function yayindakiKampanyalar(container: any, simdi = new Date()) {
  const liste = (await servis(container).listKampanyas({}, { order: { bitis: "ASC" } })).filter((k: any) => durum(k, simdi) === "yayinda")
  return liste
}

export function vitrinKampanyasi(k: any) {
  return { ad: k.ad, adres: k.adres, aciklama: k.aciklama, bitis: new Date(k.bitis).toISOString(),
    serit: k.serit, geri_sayim: k.geri_sayim, rozet: k.rozet }
}
