// Yerel test kataloğu: Eyyüb'ün fotoğraflarındaki 10 ürün kartı (CG-009).
// Ürün adları, fiyatlar, stoklar ve vergi oranı ÖRNEKTİR; gerçek ticari koşul değildir.
// Fotoğraflar vitrinde (frontend/public/urunler/<handle>/); backend görsel tutmaz, `gorsel` null döner.
// Her kart ayrı bir Medusa ürünüdür: kart adresi = ürün handle'ı. Aynı modelin renkleri `model` ile bağlanır.

export type Kategori = "klasik" | "stiletto" | "takim"
export type Secki = "gunluk" | "ofis" | "davet"
export type Renk = { ad: string; kod: string; slug: string }
export type Kart = {
  handle: string
  ad: string
  kod: string // SKU öneki
  model: string // aynı modelin diğer renk kartlarını bağlar
  kategori: Kategori
  renk: Renk
  fiyat: number // TL, KDV dahil
  numaralar: string[]
  seckiler: Secki[]
  metadata: {
    topuk_tipi: string
    topuk_cm: number | null // gerçek değer henüz bilinmiyor
    kalip: "dar" | "normal" | "genis" | null
    malzeme: string | null
    icerik: string // takımlarda ayakkabı + çanta tek satır ve tek fiyat
  }
}

const R = {
  krem: { ad: "Krem", kod: "KRM", slug: "krem" },
  siyah: { ad: "Siyah", kod: "SYH", slug: "siyah" },
  kahve: { ad: "Kahve", kod: "KHV", slug: "kahve" },
  sampanya: { ad: "Şampanya", kod: "SMP", slug: "sampanya" },
  gumus: { ad: "Gümüş", kod: "GMS", slug: "gumus" },
  antrasit: { ad: "Antrasit", kod: "ANT", slug: "antrasit" },
} satisfies Record<string, Renk>

// Mağazanın numara aralığı (Eyyüb, 2026-12-17: 35 ve 41 üretilmiyor).
export const NUMARALAR = ["36", "37", "38", "39", "40"]
export const KALDIRILAN_NUMARALAR = ["35", "41"]
const bos = { topuk_cm: null, kalip: null, malzeme: null }

export const SECKILER = [
  { handle: "gunluk", ad: "Günlük" },
  { handle: "ofis", ad: "Ofis" },
  { handle: "davet", ad: "Davet" },
] as const

export const KATEGORILER: Record<Kategori, string> = { klasik: "Klasik", stiletto: "Stiletto", takim: "Çantalı takımlar" }

const kart = (k: Omit<Kart, "numaralar"> & { numaralar?: string[] }): Kart => ({ numaralar: NUMARALAR, ...k })

export const KARTLAR: Kart[] = [
  kart({ handle: "blok-krem", ad: "Klasik Blok Topuklu", kod: "BLK", model: "blok", kategori: "klasik", renk: R.krem, fiyat: 1499,
    seckiler: ["gunluk", "ofis"], metadata: { topuk_tipi: "blok", ...bos, icerik: "ayakkabi" } }),
  kart({ handle: "blok-siyah", ad: "Klasik Blok Topuklu", kod: "BLK", model: "blok", kategori: "klasik", renk: R.siyah, fiyat: 1499,
    seckiler: ["gunluk", "ofis"], metadata: { topuk_tipi: "blok", ...bos, icerik: "ayakkabi" } }),
  kart({ handle: "kalp-krem", ad: "Kalp Tokalı Stiletto", kod: "KLP", model: "kalp", kategori: "stiletto", renk: R.krem, fiyat: 1799,
    seckiler: ["davet", "ofis"], metadata: { topuk_tipi: "ince", ...bos, icerik: "ayakkabi" } }),
  kart({ handle: "kalp-siyah", ad: "Kalp Tokalı Stiletto", kod: "KLP", model: "kalp", kategori: "stiletto", renk: R.siyah, fiyat: 1799,
    seckiler: ["davet", "ofis"], metadata: { topuk_tipi: "ince", ...bos, icerik: "ayakkabi" } }),
  kart({ handle: "sivri-kahve", ad: "Sivri Burun Stiletto", kod: "SVR", model: "sivri", kategori: "stiletto", renk: R.kahve, fiyat: 1799,
    seckiler: ["ofis", "davet"], metadata: { topuk_tipi: "ince", ...bos, icerik: "ayakkabi" } }),
  kart({ handle: "siyah-stiletto-takim", ad: "Siyah Stiletto Çanta Takımı", kod: "STK", model: "stiletto-takim", kategori: "takim", renk: R.siyah, fiyat: 2999,
    seckiler: ["davet"], metadata: { topuk_tipi: "ince", ...bos, icerik: "ayakkabi+canta" } }),
  kart({ handle: "krem-stiletto-takim", ad: "Krem Stiletto Çanta Takımı", kod: "STK", model: "stiletto-takim", kategori: "takim", renk: R.krem, fiyat: 2999,
    seckiler: ["davet"], metadata: { topuk_tipi: "ince", ...bos, icerik: "ayakkabi+canta" } }),
  kart({ handle: "sampanya-takim", ad: "Şampanya Çantalı Takım", kod: "TKM", model: "takim", kategori: "takim", renk: R.sampanya, fiyat: 2999,
    seckiler: ["davet"], metadata: { topuk_tipi: "blok", ...bos, icerik: "ayakkabi+canta" } }),
  kart({ handle: "gumus-takim", ad: "Gümüş Çantalı Takım", kod: "TKM", model: "takim", kategori: "takim", renk: R.gumus, fiyat: 2999,
    seckiler: ["davet"], metadata: { topuk_tipi: "blok", ...bos, icerik: "ayakkabi+canta" } }),
  kart({ handle: "antrasit-takim", ad: "Antrasit Çantalı Takım", kod: "TKM", model: "takim", kategori: "takim", renk: R.antrasit, fiyat: 2999,
    seckiler: ["davet"], metadata: { topuk_tipi: "blok", ...bos, icerik: "ayakkabi+canta" } }),
]

export const sku = (k: Kart, n: string) => `${k.kod}-${k.renk.kod}-${n}`

// Mağaza stoğu (Eyyüb, 2026-12-15): ürünler siparişe üretildiği için her numara 1000 gösterilir.
export const VARSAYILAN_STOK = 1000
export type StokAyari = { varsayilan: number; ozel: Record<string, number> }
export const MAGAZA_STOK: StokAyari = { varsayilan: VARSAYILAN_STOK, ozel: {} }
// Yalnız otomatik testler: küçük stok, bir tükenmiş numara ve bir son çift.
export const OZEL_STOK: Record<string, number> = {
  "BLK-KRM-36": 0, // tükenmiş numara
  "KLP-SYH-38": 1, // son çift
}
export const TEST_STOK: StokAyari = { varsayilan: 3, ozel: OZEL_STOK }
// Siparişten kargoya tahmini süre (iş günü). Eyyüb: şimdilik 3, değişebilir. Kart metadata'sı `kargoya_verilis_is_gunu` ile ürün bazında değiştirilebilir.
export const KARGOYA_VERILIS_IS_GUNU = 3
export const KARGO_TL = 49
export const KDV_ORANI = 10 // örnek oran

// Fotoğrafsız ürün: yalnız testlerde eklenir (CG-009: ayrı testte tutulsun).
export const FOTOGRAFSIZ_TEST_KARTI: Kart = kart({
  handle: "test-fotografsiz", ad: "Fotoğrafsız Test Ürünü", kod: "TST0", model: "test", kategori: "klasik", renk: R.siyah, fiyat: 999,
  numaralar: ["38"], seckiler: ["gunluk"], metadata: { topuk_tipi: "duz", ...bos, icerik: "ayakkabi" },
})
