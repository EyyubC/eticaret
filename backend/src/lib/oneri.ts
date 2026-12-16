// SSS kutusundan ürün önerisi (T-CL-010, CG-020). Yapay zekâ yok: istek kurallarla ayıklanır,
// güncel katalog ve seçilen numaranın satılabilir stoğu ile süzülür.
//
// - Kullanım (günlük/ofis/davet), ayakkabı rengi, numara, bütçe, topuk sınırı, takım tercihi ayıklanır.
// - Elbise/kıyafet rengi ayakkabı rengi sayılmaz ("siyah elbisem var").
// - Topuk sınırı belirsizse ("çok yüksek giyemiyorum") tek kısa soru sorulur.
// - Topuk yüksekliği bilinmeyen model, sınıra uygun sayılmaz.
// - Eşleşme yoksa kısıt sessizce gevşetilmez; hangi tercih değişirse seçenek çıkacağı söylenir.

import { BLOK, ISILTILI } from "./sss"

export type Secki = "gunluk" | "ofis" | "davet"
export type Tercih = {
  secki?: Secki
  renk?: string // katalog renk slug'ı
  numara?: string
  butce?: number // TL, en fazla
  topukMax?: number // cm, en fazla
  topukBelirsiz?: boolean
  takim?: boolean // true: çantalı takım, false: yalnız ayakkabı
}

// SSS listesinde kesin bilinen topuk yükseklikleri (katalog metadata'sı doluysa o önceliklidir).
const BILINEN_TOPUK_CM: Record<string, number> = Object.fromEntries([...BLOK, ...ISILTILI].map((h) => [h, 5]))

const sade = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "")

// Açık öneri isteği ("önerir misiniz", "tavsiye") her zaman; "arıyorum/istiyorum" gibi zayıf ifadeler yalnız
// en az bir ürün tercihi (kullanım, renk, numara, takım, bütçe, topuk) varsa öneri sayılır ("iade etmek istiyorum" değil).
const GUCLU = /\b(oner|tavsiye|ne giyeyim|ne giysem|hangi modeli? (alayim|almaliyim|secmeliyim))/
const ZAYIF = /\b(ariyorum|bakiyorum|istiyorum|lazim|uygun model|secenek|hangi model)/
export function oneriIstegiMi(soru: string) {
  const m = sade(soru)
  if (GUCLU.test(m)) return true
  if (!ZAYIF.test(m)) return false
  const t = tercihleriAyikla(soru)
  return !!(t.secki || t.renk || t.numara || t.takim !== undefined || t.butce || t.topukMax != null || t.topukBelirsiz)
}

const SECKI: [RegExp, Secki][] = [
  [/\b(dugun|nisan|kina|davet|mezuniyet|balo|nikah|soz|gece|parti|ozel gun)/, "davet"],
  [/\b(ofis|is yeri|isyeri|ise gidip|is icin|toplanti|calisirken|mesai)/, "ofis"],
  [/\b(gunluk|her gun|gezme|gunduz)/, "gunluk"],
]
const RENK: [RegExp, string][] = [
  [/^siyah/, "siyah"], [/^krem/, "krem"], [/^kahve/, "kahve"], [/^sampanya/, "sampanya"],
  [/^gumus/, "gumus"], [/^antrasit/, "antrasit"],
]
const KIYAFET = /^(elbise|kiyafet|etek|abiye|takim elbise|ceket|pantolon|gomlek|bluz)/

export function tercihleriAyikla(soru: string): Tercih {
  const t: Tercih = {}
  const m = sade(soru)
  const kelimeler = m.split(/[^a-z0-9]+/).filter(Boolean)

  for (const [r, s] of SECKI) if (r.test(m)) { t.secki = s; break }

  kelimeler.forEach((k, i) => {
    if (t.renk) return
    const renk = RENK.find(([r]) => r.test(k))?.[1]
    if (!renk) return
    const sonra = kelimeler[i + 1] ?? "", once = kelimeler[i - 1] ?? ""
    if (KIYAFET.test(sonra) || KIYAFET.test(once)) return // elbisenin rengi, ayakkabının değil
    t.renk = renk
  })

  // Bütçe: "2500 TL", "3.000 liraya kadar", "en fazla 2000" (cm değilse)
  const butce = m.match(/(\d[\d.]*)\s*(tl|lira|₺)/) ?? m.match(/en fazla\s*(\d[\d.]{2,})(?!\s*(cm|santim))/)
  if (butce) t.butce = Number(butce[1].replace(/\./g, ""))

  // Topuk: "en fazla 5 cm", "5 cm'den yüksek olmasın", "7 santim"
  const cm = m.match(/(\d+(?:[.,]\d)?)\s*(cm|santim|santimetre)/)
  if (cm && /topu|yuksek|cm|santim/.test(m)) t.topukMax = Number(cm[1].replace(",", "."))
  else if (/(yuksek|uzun)\s*(topuk|topugu)?[^.]{0,30}(giyemiyorum|giyemem|olmasin|istemiyorum|rahat etmiyorum|zor)|alcak|kisa topuk|basik/.test(m))
    t.topukBelirsiz = true

  // Açıkça sorulan katalog dışı numaraları da filtrele.
  const acikNumara = m.match(/\b(\d{2})\s*(?:numara|no\b)/)
  if (acikNumara) t.numara = acikNumara[1]
  else {
    for (const x of m.matchAll(/\b(3[5-9]|4[01])\b(?!\s*(cm|santim|tl|lira|[.,]\d))/g)) { t.numara = x[1]; break }
  }

  if (/cantasiz|sadece ayakkabi|yalniz ayakkabi|canta istemiyorum/.test(m)) t.takim = false
  else if (/cantali|takim|canta/.test(m)) t.takim = true
  return t
}

export type KatalogUrunu = {
  handle: string; ad: string; kategori: string | null; renk: { ad: string; slug: string } | null
  seckiler: string[]; topuk_cm: number | null; fiyat: { en_az: number | null }
  varyantlar: { numara: string | null; stok: number | null; fiyat: number | null }[]
}

export type OneriKarti = {
  handle: string; ad: string; renk: string | null; fiyat: number | null; topuk_cm: number | null
  canta_dahil: boolean; gerekce: string; link: string
}

export type OneriSonucu =
  | { tur: "oneri"; tercih: Tercih; oneriler: OneriKarti[]; metin: string }
  | { tur: "soru"; tercih: Tercih; metin: string; tercihsiz?: boolean }
  | { tur: "oneri_yok"; tercih: Tercih; metin: string; degistir: string[] }

const SECKI_AD: Record<Secki, string> = { gunluk: "günlük kullanım", ofis: "ofis", davet: "davet ve düğün" }
const topukCm = (u: KatalogUrunu) => u.topuk_cm ?? BILINEN_TOPUK_CM[u.handle] ?? null
const tl = (n: number) => n.toLocaleString("tr-TR") + " TL"

type Kosul = { ad: string; uyar: (u: KatalogUrunu) => boolean }

function kosullar(t: Tercih): Kosul[] {
  const k: Kosul[] = []
  if (t.secki) k.push({ ad: "kullanım alanı", uyar: (u) => u.seckiler.includes(t.secki!) })
  if (t.renk) k.push({ ad: "renk", uyar: (u) => u.renk?.slug === t.renk })
  if (t.takim !== undefined) k.push({ ad: t.takim ? "çantalı takım tercihi" : "yalnız ayakkabı tercihi", uyar: (u) => (u.kategori === "takim") === t.takim })
  if (t.butce != null) k.push({ ad: "bütçe", uyar: (u) => u.fiyat.en_az != null && u.fiyat.en_az <= t.butce! })
  if (t.topukMax != null) k.push({ ad: "topuk sınırı", uyar: (u) => { const h = topukCm(u); return h != null && h <= t.topukMax! } })
  if (t.numara) k.push({ ad: `${t.numara} numara`, uyar: (u) => u.varyantlar.some((v) => v.numara === t.numara) })
  return k
}

export function oner(soru: string, urunler: KatalogUrunu[]): OneriSonucu {
  const t = tercihleriAyikla(soru)
  if (t.topukBelirsiz && t.topukMax == null)
    return { tur: "soru", tercih: t, metin: "Topuk yüksekliği en fazla kaç cm olsun? Örneğin \"5 cm\" yazabilirsiniz." }
  const k = kosullar(t)
  if (!k.length)
    return { tur: "soru", tercih: t, metin: "Hangi kullanım için (günlük, ofis, davet) ve kaç numara arıyorsunuz?", tercihsiz: true }

  // Aynı numara hem satılabilir hem de bütçeye uygun olmalı. Diğer
  // numaraların fiyatları yalnız numara tercihi kaldırılırsa geçerli.
  const satilabilir = urunler.flatMap(u => u.varyantlar.flatMap(v =>
    v.numara && (v.stok === null || v.stok > 0) && v.fiyat != null && Number.isFinite(v.fiyat) && v.fiyat >= 0
      ? [{ ...u, varyantlar: [v], fiyat: { en_az: v.fiyat } }]
      : []
  ))
  const uyan = satilabilir.filter(u => k.every(x => x.uyar(u)))
    .sort((a, b) => a.fiyat.en_az - b.fiyat.en_az)
  const modeller = new Map<string, typeof uyan[number]>()
  for (const u of uyan) if (!modeller.has(u.handle)) modeller.set(u.handle, u)
  if (!uyan.length) {
    // Tek bir tercih değişirse seçenek çıkıyor mu? Gevşetmeden yalnız söylenir.
    const degistir = k.filter((x) => satilabilir.some((u) => k.every((y) => y === x || y.uyar(u)))).map((x) => x.ad)
    const metin = degistir.length
      ? `Bu tercihlerle stokta uygun model bulamadık. Şu tercihlerden birini değiştirirseniz seçenek gösterebiliriz: ${degistir.join(", ")}.`
      : "Bu tercihlerle stokta uygun model bulamadık. Tercihlerinizi biraz değiştirip yeniden sorabilir ya da soruyu mağazaya iletebilirsiniz."
    return { tur: "oneri_yok", tercih: t, metin, degistir }
  }

  const oneriler = [...modeller.values()]
    .slice(0, 3)
    .map((u) => {
      const h = topukCm(u)
      const parcalar = [
        t.secki && `${SECKI_AD[t.secki]} için uygun`,
        t.numara && `${t.numara} numara stokta`,
        h != null && `topuk ${h} cm`,
        u.kategori === "takim" && "çanta dahil",
        t.butce && u.fiyat.en_az != null && `${tl(u.fiyat.en_az)}, bütçenizin içinde`,
      ].filter(Boolean) as string[]
      if (parcalar.length) parcalar[0] = parcalar[0][0].toLocaleUpperCase("tr-TR") + parcalar[0].slice(1)
      return {
        handle: u.handle, ad: u.ad, renk: u.renk?.ad ?? null, fiyat: u.fiyat.en_az, topuk_cm: h,
        canta_dahil: u.kategori === "takim", gerekce: parcalar.join(" · ") || "Tercihlerinize uygun", link: "/urun/" + u.handle,
      }
    })
  const metin = oneriler.length === 1 ? "Tercihlerinize uyan model:" : `Tercihlerinize uyan ${oneriler.length} model:`
  return { tur: "oneri", tercih: t, oneriler, metin }
}
