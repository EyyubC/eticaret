import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils"
import { asama, siparisleriGetir } from "./panel"
import { hesapMusterisi } from "./uyelik"
import { URUN_YORUM } from "../modules/urun-yorum"

// Müşteri değerlendirmeleri (yıldız + yorum). Sözleşme: CL-029 (collaboration/INBOX_CHATGPT.md).
//
// Kurallar:
// - Yalnız üye yazar; o ürünü içeren ve panelde "Teslim edildi" işaretlenmiş kendi siparişi olmalı.
//   (Misafir siparişleri e-posta onayıyla hesaba bağlanınca bu hak da gelir.)
// - Her üye her ürün için tek değerlendirme yazar; yeniden gönderirse kaydı güncellenir ve yeniden onaya düşer.
// - Yeni/düzenlenen değerlendirme "bekliyor" durumundadır; mağaza panelden yayınlayınca vitrinde görünür
//   ve ortalamaya girer. Gizlenen değerlendirme silinmez, vitrinde görünmez.

export const PUANLAR = [1, 2, 3, 4, 5] as const
export const KALIPLAR = ["dar", "tam", "genis"] as const
export const METIN_EN_AZ = 10
export const METIN_EN_COK = 1000
export const YANIT_EN_COK = 1000

const servis = (c: any) => c.resolve(URUN_YORUM) as any

// Hata biçimi: 400 { type: "invalid_data", kod: "yorum", message, alanlar: { alan: neden } }
export class YorumHatasi extends Error {
  constructor(message: string, public alanlar: Record<string, string>) { super(message) }
}

const temizHandle = (h: unknown) => String(h ?? "").trim().toLowerCase()
// Varyant adı "Siyah / 38" biçiminde; numara son parçadır.
const numaraAl = (t: unknown) => (t ? String(t).split("/").pop()!.trim() || null : null)

// "Ayşe Demir" → "Ayşe D."; isim_gizle → "A*** D***". Ad yoksa "Müşteri".
export function gorunenAd(ad?: string | null, soyad?: string | null, gizle = false) {
  const a = String(ad ?? "").trim().split(/\s+/)[0] ?? ""
  const s = String(soyad ?? "").trim()
  if (!a && !s) return "Müşteri"
  const bas = (x: string) => x.charAt(0).toLocaleUpperCase("tr-TR")
  if (gizle) return [a, s].filter(Boolean).map((x) => bas(x) + "***").join(" ")
  return [a, s ? bas(s) + "." : ""].filter(Boolean).join(" ")
}

// Vitrine giden biçim: müşteri kimliği ve sipariş bilgisi dışarı çıkmaz.
export function vitrinYorumu(y: any) {
  return {
    id: y.id, ad: y.ad, puan: Number(y.puan), metin: y.metin ?? null, numara: y.numara ?? null, kalip: y.kalip ?? null,
    tarih: y.yayin_tarihi ?? y.created_at,
    satici_yaniti: y.satici_yaniti ?? null, yanit_tarihi: y.yanit_tarihi ?? null,
  }
}

export function benimYorumum(y: any) {
  return {
    handle: y.urun_handle, urun_adi: y.urun_adi, puan: Number(y.puan), metin: y.metin ?? null, kalip: y.kalip ?? null,
    numara: y.numara ?? null, ad: y.ad, durum: y.durum as "bekliyor" | "yayinda" | "gizli",
    tarih: y.updated_at ?? y.created_at, satici_yaniti: y.satici_yaniti ?? null, yanit_tarihi: y.yanit_tarihi ?? null,
  }
}

const yuvarla = (n: number) => Math.round(n * 10) / 10

export function ozetHesapla(yorumlar: { puan: number; kalip?: string | null }[]) {
  const dagilim: Record<"1" | "2" | "3" | "4" | "5", number> = { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 }
  const kalip = { dar: 0, tam: 0, genis: 0 }
  let toplam = 0
  for (const y of yorumlar) {
    const p = Number(y.puan)
    dagilim[String(p) as keyof typeof dagilim]++
    toplam += p
    if (y.kalip && y.kalip in kalip) kalip[y.kalip as keyof typeof kalip]++
  }
  return { adet: yorumlar.length, ortalama: yorumlar.length ? yuvarla(toplam / yorumlar.length) : null, dagilim, kalip }
}

async function yayindakiUrunler(container: any, handles?: string[]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const filters: Record<string, unknown> = { status: ProductStatus.PUBLISHED }
  if (handles) filters.handle = handles
  const { data } = await query.graph({ entity: "product", fields: ["handle", "title", "thumbnail"], filters })
  return new Map((data as any[]).map((p) => [p.handle as string, p]))
}

// GET /store/yorumlar?handle= — tek ürünün yayındaki değerlendirmeleri ve özeti.
export async function urunYorumlari(container: any, handle: unknown, siralama: unknown, limit: unknown, offset: unknown) {
  const h = temizHandle(handle)
  const bos = { ozet: ozetHesapla([]), yorumlar: [], toplam: 0 }
  if (!h) return bos
  const hepsi: any[] = await servis(container).listYorums({ urun_handle: h, durum: "yayinda" }, { take: 5000 })
  const sira = String(siralama ?? "yeni")
  const zaman = (y: any) => +new Date(y.yayin_tarihi ?? y.created_at)
  hepsi.sort((a, b) =>
    sira === "yuksek" ? b.puan - a.puan || zaman(b) - zaman(a)
    : sira === "dusuk" ? a.puan - b.puan || zaman(b) - zaman(a)
    : sira === "yorumlu" ? Number(!!b.metin) - Number(!!a.metin) || zaman(b) - zaman(a)
    : zaman(b) - zaman(a))
  const l = Math.min(Math.max(parseInt(String(limit ?? 10), 10) || 10, 1), 50)
  const o = Math.max(parseInt(String(offset ?? 0), 10) || 0, 0)
  return { ozet: ozetHesapla(hepsi), yorumlar: hepsi.slice(o, o + l).map(vitrinYorumu), toplam: hepsi.length }
}

// GET /store/yorumlar/ozet?handles=a,b — ürün kartları için yalnız ortalama ve adet. handles yoksa tüm yayındaki ürünler.
export async function yorumOzetleri(container: any, handles: unknown) {
  const liste = handles === undefined || handles === ""
    ? undefined
    : [...new Set(String(handles).split(",").map(temizHandle).filter(Boolean))].slice(0, 100)
  const urunler = await yayindakiUrunler(container, liste)
  const filtre: Record<string, unknown> = { durum: "yayinda", urun_handle: [...urunler.keys()] }
  const yorumlar: any[] = urunler.size ? await servis(container).listYorums(filtre, { select: ["urun_handle", "puan"], take: 100000 }) : []
  const grup = new Map<string, { puan: number }[]>()
  for (const y of yorumlar) grup.set(y.urun_handle, [...(grup.get(y.urun_handle) ?? []), y])
  const ozetler: Record<string, { ortalama: number | null; adet: number }> = {}
  for (const h of urunler.keys()) {
    const o = ozetHesapla(grup.get(h) ?? [])
    ozetler[h] = { ortalama: o.ortalama, adet: o.adet }
  }
  return { ozetler }
}

// Üyenin değerlendirebileceği ürünler: teslim edilmiş kendi siparişlerindeki yayındaki ürünler (en yeni sipariş esas).
export async function yorumHaklari(container: any, musteriId: string) {
  const siparisler = (await siparisleriGetir(container, { customer_id: musteriId })).filter((o) => asama(o) === "teslim")
  const hak = new Map<string, { handle: string; urun_adi: string; numara: string | null; siparis_id: string; siparis_no: number; teslim_tarihi: string | null; gorsel: string | null }>()
  for (const o of siparisler) { // yeniden eskiye
    for (const i of o.items ?? []) {
      const h = temizHandle(i.product_handle)
      if (!h || hak.has(h)) continue
      hak.set(h, {
        handle: h, urun_adi: i.product_title ?? i.title, numara: numaraAl(i.variant_title),
        siparis_id: o.id, siparis_no: o.display_id, teslim_tarihi: o.metadata?.panel?.teslim_tarihi ?? null, gorsel: i.thumbnail ?? null,
      })
    }
  }
  const yayinda = await yayindakiUrunler(container, [...hak.keys()])
  return [...hak.values()].filter((x) => yayinda.has(x.handle)).map((x) => ({ ...x, urun_adi: yayinda.get(x.handle).title ?? x.urun_adi }))
}

// GET /store/hesap/yorumlar
export async function hesapYorumlari(container: any, musteriId: string) {
  const m = await hesapMusterisi(container, musteriId)
  const [haklar, yorumlar] = await Promise.all([
    yorumHaklari(container, m.id),
    servis(container).listYorums({ musteri_id: m.id }, { order: { updated_at: "DESC" }, take: 500 }),
  ])
  const yazilan = new Set((yorumlar as any[]).map((y) => y.urun_handle))
  return {
    yorumlanabilir: haklar.filter((h) => !yazilan.has(h.handle)).map(({ siparis_id: _s, ...h }) => h),
    yorumlarim: (yorumlar as any[]).map(benimYorumum),
  }
}

type Govde = { handle?: unknown; puan?: unknown; metin?: unknown; kalip?: unknown; isim_gizle?: unknown }

export function yorumDogrula(g: Govde) {
  const alanlar: Record<string, string> = {}
  const handle = temizHandle(g.handle)
  if (!handle) alanlar.handle = "zorunlu"
  const puan = Number(g.puan)
  if (!PUANLAR.includes(puan as any)) alanlar.puan = "gecersiz"
  const metinHam = g.metin === undefined || g.metin === null ? "" : String(g.metin).replace(/\s+/g, " ").trim()
  if (metinHam && metinHam.length < METIN_EN_AZ) alanlar.metin = "kisa"
  if (metinHam.length > METIN_EN_COK) alanlar.metin = "uzun"
  const kalip = g.kalip === undefined || g.kalip === null || g.kalip === "" ? null : String(g.kalip)
  if (kalip !== null && !KALIPLAR.includes(kalip as any)) alanlar.kalip = "gecersiz"
  if (g.isim_gizle !== undefined && typeof g.isim_gizle !== "boolean") alanlar.isim_gizle = "gecersiz"
  if (Object.keys(alanlar).length) throw new YorumHatasi("Değerlendirme bilgilerinde eksik veya hatalı alan var", alanlar)
  return { handle, puan, metin: metinHam || null, kalip: kalip as (typeof KALIPLAR)[number] | null, isim_gizle: g.isim_gizle === true }
}

// POST /store/hesap/yorumlar — yaz ya da güncelle. Her durumda yeniden "bekliyor" olur.
export async function yorumYaz(container: any, musteriId: string, govde: Govde) {
  const m = await hesapMusterisi(container, musteriId)
  const v = yorumDogrula(govde ?? {})
  const hak = (await yorumHaklari(container, m.id)).find((h) => h.handle === v.handle)
  if (!hak) {
    throw new YorumHatasi("Bu ürünü değerlendirebilmek için ürünün sana teslim edilmiş olması gerekir", { handle: "teslim_yok" })
  }
  const locking: any = container.resolve(Modules.LOCKING)
  return await locking.execute(`yorum:${m.id}:${v.handle}`, async () => {
    const s = servis(container)
    const [eski] = await s.listYorums({ musteri_id: m.id, urun_handle: v.handle }, { take: 1 })
    const alanlar = {
      urun_adi: hak.urun_adi, siparis_id: hak.siparis_id, numara: hak.numara,
      ad: gorunenAd(m.first_name, m.last_name, v.isim_gizle),
      puan: v.puan, metin: v.metin, kalip: v.kalip, durum: "bekliyor", yayin_tarihi: null,
    }
    const y = eski
      ? (await s.updateYorums([{ id: eski.id, ...alanlar }]))[0]
      : await s.createYorums({ urun_handle: v.handle, musteri_id: m.id, ...alanlar })
    return benimYorumum(y)
  })
}

// DELETE /store/hesap/yorumlar/:handle — yalnız kendi değerlendirmesi. Yoksa sessizce geçer.
export async function yorumSil(container: any, musteriId: string, handle: unknown) {
  const m = await hesapMusterisi(container, musteriId)
  const s = servis(container)
  const bulunan = await s.listYorums({ musteri_id: m.id, urun_handle: temizHandle(handle) }, { select: ["id"] })
  if (bulunan.length) await s.deleteYorums(bulunan.map((y: any) => y.id))
  return { silinen: bulunan.length }
}

// Panel: yayınla / gizle / satıcı yanıtı.
export async function panelYorumIslem(container: any, id: string, g: { islem?: unknown; yanit?: unknown }) {
  const s = servis(container)
  const [y] = await s.listYorums({ id }, { take: 1 })
  if (!y) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Değerlendirme bulunamadı")
  const guncel: Record<string, unknown> = { id: y.id }
  if (g.islem !== undefined) {
    if (g.islem === "yayinla") Object.assign(guncel, { durum: "yayinda", yayin_tarihi: y.yayin_tarihi ?? new Date() })
    else if (g.islem === "gizle") guncel.durum = "gizli"
    else throw new MedusaError(MedusaError.Types.INVALID_DATA, "Bilinmeyen işlem")
  }
  if (g.yanit !== undefined) {
    const yanit = g.yanit === null ? "" : String(g.yanit).trim()
    if (yanit.length > YANIT_EN_COK) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Yanıt en çok ${YANIT_EN_COK} karakter olabilir`)
    Object.assign(guncel, yanit ? { satici_yaniti: yanit, yanit_tarihi: new Date() } : { satici_yaniti: null, yanit_tarihi: null })
  }
  if (Object.keys(guncel).length === 1) throw new MedusaError(MedusaError.Types.INVALID_DATA, "islem ya da yanit gönderilmeli")
  const [yeni] = await s.updateYorums([guncel])
  return yeni
}
