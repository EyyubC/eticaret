// Sitede ürün arama (T-CL-017). Yapay zekâsız, kural tabanlı.
// Ürün adı, renk, topuk tipi, kategori, seçki ve malzemede arar. Türkçe karakter ve büyük/küçük harf duyarsızdır:
// "gumus", "GÜMÜŞ" ve "gümüş" aynı sonucu verir. Sorgudaki numara (36-40) o numarası stokta olan ürünleri süzer.

export const normalize = (s: string) =>
  String(s ?? "").toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim()

// Müşterinin kullanabileceği eş anlamlılar: sorgudaki kelime → ürünlerde aranacak kelimeler.
const ES_ANLAMLI: Record<string, string[]> = {
  ince: ["ince", "stiletto"],
  stiletto: ["stiletto", "ince"],
  kalin: ["blok"],
  kut: ["blok"],
  blok: ["blok"],
  canta: ["canta", "takim"],
  cantali: ["canta", "takim"],
  takim: ["takim", "canta"],
  bej: ["krem"],
  ekru: ["krem"],
  kahverengi: ["kahve"],
  gri: ["antrasit", "gumus"],
  fume: ["antrasit"],
  gold: ["sampanya"],
  altin: ["sampanya"],
  silver: ["gumus"],
  gece: ["davet"],
  dugun: ["davet"],
  abiye: ["davet"],
  is: ["ofis"],
}

// Aramada anlamı olmayan dolgu kelimeleri.
const DOLGU = new Set(["ve", "ile", "icin", "bir", "en", "cok", "model", "modeli", "ayakkabi", "ayakkabisi", "topuklu", "topuk", "numara", "no", "beden", "renk", "renkli"])

export type AramaSonucu<T> = { urun: T; puan: number }

type Alan = { metin: string; agirlik: number }

function alanlar(u: any): Alan[] {
  const renkler = (u.renkler ?? []).map((r: any) => r.ad).join(" ")
  return [
    { metin: u.ad ?? "", agirlik: 5 },
    { metin: renkler, agirlik: 4 },
    { metin: u.topuk_tipi ?? "", agirlik: 3 },
    { metin: `${u.kategori ?? ""} ${u.kategori_ad ?? ""}`, agirlik: 3 },
    { metin: u.icerik === "ayakkabi+canta" ? "canta takim" : "", agirlik: 2 },
    { metin: (u.seckiler ?? []).join(" "), agirlik: 2 },
    { metin: `${u.malzeme ?? ""} ${u.kalip ?? ""}`, agirlik: 2 },
    { metin: u.aciklama ?? "", agirlik: 1 },
  ].map((a) => ({ ...a, metin: normalize(a.metin) }))
}

// Bir sorgu kelimesinin ürün alanlarındaki en iyi eşleşme puanı. Tam kelime > kelime başı (en az 3 harf).
function kelimePuani(kelime: string, al: Alan[]): number {
  const adaylar = ES_ANLAMLI[kelime] ?? [kelime]
  let enIyi = 0
  for (const a of al) {
    const sozcukler = a.metin.split(" ")
    for (const aday of adaylar) {
      if (sozcukler.includes(aday)) enIyi = Math.max(enIyi, a.agirlik * 2)
      else if (aday.length >= 3 && sozcukler.some((s) => s.startsWith(aday))) enIyi = Math.max(enIyi, a.agirlik)
    }
  }
  return enIyi
}

export function sorguyuAyir(q: string) {
  const kelimeler = normalize(q).split(" ").filter(Boolean)
  const numaralar = kelimeler.filter((k) => /^(3[0-9]|4[0-9])$/.test(k))
  const sozcukler = kelimeler.filter((k) => !numaralar.includes(k) && !DOLGU.has(k))
  return { numara: numaralar[0] ?? null, sozcukler }
}

// Her sorgu kelimesi ürünün bir alanında geçmelidir (VE araması). Sonuçlar puana, eşitse ada göre sıralanır.
export function ara<T = any>(q: string, urunler: T[]): { sonuclar: AramaSonucu<T>[]; numara: string | null; sozcukler: string[] } {
  const { numara, sozcukler } = sorguyuAyir(q)
  const sonuclar: AramaSonucu<T>[] = []
  for (const u of urunler as any[]) {
    if (numara && !(u.stokta_numaralar ?? []).includes(numara)) continue
    const al = alanlar(u)
    let puan = 0
    let hepsi = true
    for (const k of sozcukler) {
      const p = kelimePuani(k, al)
      if (!p) { hepsi = false; break }
      puan += p
    }
    if (!hepsi) continue
    if (!sozcukler.length && !numara) continue
    sonuclar.push({ urun: u, puan })
  }
  sonuclar.sort((a: any, b: any) => b.puan - a.puan || String(a.urun.ad).localeCompare(String(b.urun.ad), "tr"))
  return { sonuclar, numara, sozcukler }
}

// Arama kutusu için yazarken öneri: ürün adları, renkler ve topuk tipleri içinde başı eşleşenler.
export function oneriler(q: string, urunler: any[], adet = 6): string[] {
  const n = normalize(q)
  if (n.length < 2) return []
  const havuz = new Map<string, string>()
  for (const u of urunler) {
    for (const s of [u.ad, ...(u.renkler ?? []).map((r: any) => r.ad), u.kategori_ad, u.topuk_tipi ? `${u.topuk_tipi} topuk` : null]) {
      if (s) havuz.set(normalize(s), s)
    }
  }
  return [...havuz.entries()]
    .filter(([k]) => k.startsWith(n) || k.split(" ").some((w) => w.startsWith(n)))
    .sort(([a], [b]) => Number(!a.startsWith(n)) - Number(!b.startsWith(n)) || a.localeCompare(b))
    .slice(0, adet).map(([, v]) => v)
}
