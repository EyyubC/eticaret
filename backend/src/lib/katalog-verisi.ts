// Yerel test kataloğu. Ürün adları, fiyatlar, stoklar ve vergi oranı örnektir; gerçek ticari koşul değildir.
// Fotoğraf yok: vitrin kare boş alan gösterir. Eyyüb'ün fotoğrafları sonra eklenecek.

export type Renk = { ad: string; kod: string; slug: string }
export type Model = {
  ad: string
  handle: string
  kod: string
  fiyat: number // TL, KDV dahil
  renkler: Renk[]
  numaralar: string[]
  seckiler: ("gunluk" | "ofis" | "davet")[]
  metadata: { topuk_cm: number; kalip: "dar" | "normal" | "genis"; malzeme: string }
  aciklama: string
}

const R = {
  siyah: { ad: "Siyah", kod: "SYH", slug: "siyah" },
  beyaz: { ad: "Beyaz", kod: "BYZ", slug: "beyaz" },
  taba: { ad: "Taba", kod: "TBA", slug: "taba" },
  lacivert: { ad: "Lacivert", kod: "LCV", slug: "lacivert" },
  kahve: { ad: "Kahve", kod: "KHV", slug: "kahve" },
  nude: { ad: "Nude", kod: "NUD", slug: "nude" },
  bej: { ad: "Bej", kod: "BEJ", slug: "bej" },
} satisfies Record<string, Renk>

const aralik = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i))

export const SECKILER = [
  { handle: "gunluk", ad: "Günlük" },
  { handle: "ofis", ad: "Ofis" },
  { handle: "davet", ad: "Davet" },
] as const

export const MODELLER: Model[] = [
  { ad: "Klasik Deri Sneaker", handle: "klasik-deri-sneaker", kod: "KDS", fiyat: 1299, renkler: [R.siyah, R.beyaz], numaralar: aralik(36, 44),
    seckiler: ["gunluk"], metadata: { topuk_cm: 3, kalip: "normal", malzeme: "Deri" }, aciklama: "Her gün giyilecek sade deri sneaker." },
  { ad: "Süet Loafer", handle: "suet-loafer", kod: "SLF", fiyat: 1899, renkler: [R.taba, R.lacivert], numaralar: aralik(39, 44),
    seckiler: ["ofis", "davet"], metadata: { topuk_cm: 2, kalip: "normal", malzeme: "Süet" }, aciklama: "Bağcıksız, yumuşak süet loafer." },
  { ad: "Deri Oxford", handle: "deri-oxford", kod: "DOX", fiyat: 2499, renkler: [R.siyah, R.kahve], numaralar: aralik(39, 44),
    seckiler: ["ofis", "davet"], metadata: { topuk_cm: 3, kalip: "dar", malzeme: "Deri" }, aciklama: "Klasik bağcıklı oxford." },
  { ad: "Stiletto", handle: "stiletto", kod: "STL", fiyat: 1799, renkler: [R.siyah, R.nude], numaralar: aralik(36, 40),
    seckiler: ["davet"], metadata: { topuk_cm: 9, kalip: "dar", malzeme: "Rugan" }, aciklama: "İnce topuklu davet ayakkabısı." },
  { ad: "Günlük Babet", handle: "gunluk-babet", kod: "BBT", fiyat: 999, renkler: [R.siyah, R.bej], numaralar: aralik(36, 41),
    seckiler: ["gunluk", "ofis"], metadata: { topuk_cm: 1, kalip: "genis", malzeme: "Deri" }, aciklama: "Geniş kalıplı, rahat babet." },
  { ad: "Kısa Bot", handle: "kisa-bot", kod: "KBT", fiyat: 2199, renkler: [R.kahve], numaralar: aralik(36, 44),
    seckiler: ["gunluk"], metadata: { topuk_cm: 4, kalip: "normal", malzeme: "Deri" }, aciklama: "Fermuarlı kısa bot." },
]

export const sku = (m: Model, r: Renk, n: string) => `${m.kod}-${r.kod}-${n}`

// Test için özel stoklar: bir tükenmiş numara, bir son çift. Diğerleri VARSAYILAN_STOK.
export const VARSAYILAN_STOK = 3
export const OZEL_STOK: Record<string, number> = {
  "KDS-BYZ-36": 0, // tükenmiş numara
  "KDS-SYH-40": 1, // son çift
}
export const KARGO_TL = 49
export const KDV_ORANI = 10 // örnek oran
