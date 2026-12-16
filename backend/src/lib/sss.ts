// Basit, yapay zekâsız SSS yanıtlayıcı (T-CL-009). Kaynak: Eyyüb'ün ilettiği GPT SSS listesi (2026-12-16).
//
// Kurallar (GPT'nin listesiyle):
// - Ürün sayfasındaysa yalnız o ürüne ait veya genel bilgi kullanılır; bir modelin özelliği başka modele uygulanmaz.
// - Bilinmeyen ölçü tahmin edilmez (ör. 38 numaranın cm'si: satıcı yanıtları çelişkili, kesin cevap yok).
// - Kargo süresi/ücreti ve stok sunucudaki güncel değerden gelir.
// - Eşleşme yoksa soru mağazanın paneline düşer. Panelde "otomatik yanıtlara ekle" denilen cevaplar
//   o ürün için bilgi bankasına girer.

import { KARGO_TL, KARGOYA_VERILIS_IS_GUNU } from "./katalog-verisi"

export const BLOK = ["blok-siyah", "blok-krem"]
export const ISILTILI = ["gumus-takim", "sampanya-takim", "antrasit-takim"]
export const TAKIM = [...ISILTILI, "krem-stiletto-takim", "siyah-stiletto-takim"]

export type SssKaydi = {
  konu: string
  sorular: string[]
  cevap: string | ((b: Baglam) => string)
  urunler?: string[] // yoksa her üründe geçerli genel bilgi
  dinamik?: "stok"
}
export type Baglam = { handle?: string | null }

export const SSS: SssKaydi[] = [
  { konu: "kalip", urunler: BLOK, cevap: "Klasik blok topuklu modelimiz hafif geniş kalıptır.",
    sorular: ["Ayakkabı tam kalıp mı?", "Kalıbı nasıl?", "Dar mı geniş mi?", "Kalıp dar mı?", "Büyük mü küçük mü geliyor?"] },
  { konu: "kalip", urunler: ISILTILI, cevap: "Işıltılı çantalı takımlarımız tam kalıptır.",
    sorular: ["Ayakkabı tam kalıp mı?", "Kalıbı nasıl?", "Dar mı geniş mi?", "Kalıp dar mı?", "Büyük mü küçük mü geliyor?"] },
  { konu: "numara-secimi", cevap: "Genellikle kendi numaranızı tercih etmenizi öneriyoruz.",
    sorular: ["Kendi numaramı mı almalıyım?", "Hangi numarayı almalıyım?", "Bir büyük numara mı almalıyım?", "Numara seçimi nasıl olmalı?"] },
  { konu: "tarakli", urunler: BLOK,
    cevap: "Klasik blok topuklu modelimiz geniş burun yapısıyla taraklı ayaklara uygun olabilir. Ancak çok geniş ayaklarda ön kısmı sıkabilir.",
    sorular: ["Taraklı ayaklara uygun mu?", "Taraklı ayağım var olur mu?"] },
  { konu: "genis-ayak", cevap: "Hafif geniş kalıplı klasik blok topuklu modellerimizi inceleyebilirsiniz.",
    sorular: ["Ayağım geniş, hangi modeli önerirsiniz?", "Geniş ayak için hangi model?", "Geniş ayaklara hangi ayakkabı uygun?"] },
  { konu: "iki-numara",
    cevap: "Ayak uzunluğunuzu ve normalde kullandığınız numarayı mağazaya yazarsanız size yardımcı olalım. Ayak ölçünüzü topuktan en uzun parmağa kadar ölçebilirsiniz.",
    sorular: ["İki numara arasında kaldım, ne yapmalıyım?", "İki numara arasındayım", "Arada kaldım hangisini alayım?"] },
  { konu: "cm-36", urunler: ["blok-siyah"], cevap: "Siyah klasik blok topuklu modelimizde 36 numara 23,5 cm'dir.",
    sorular: ["36 numara kaç cm?", "36 numaranın iç uzunluğu ne kadar?"] },
  { konu: "cm-40", urunler: ["blok-siyah"], cevap: "Siyah klasik blok topuklu modelimizde 40 numara 26,5 cm'dir.",
    sorular: ["40 numara kaç cm?", "40 numaranın iç uzunluğu ne kadar?"] },
  { konu: "olcum",
    cevap: "Ayakta dururken topuğunuzdan en uzun parmağınıza kadar ölçebilirsiniz. İki ayağınız farklıysa büyük olanı esas alabilirsiniz.",
    sorular: ["Ayak ölçümü nasıl alabilirim?", "Ayağımı nasıl ölçerim?", "Ayak uzunluğu nasıl ölçülür?"] },
  { konu: "topuk", urunler: BLOK, cevap: "Klasik blok topuklu modelimizin topuk yüksekliği 5 cm'dir.",
    sorular: ["Topuk boyu kaç cm?", "Topuğu ne kadar yüksek?", "Topuk yüksekliği nedir?"] },
  { konu: "topuk", urunler: ISILTILI, cevap: "Işıltılı çantalı takımlarımızın topuk yüksekliği 5 cm'dir.",
    sorular: ["Topuk boyu kaç cm?", "Topuğu ne kadar yüksek?", "Topuk yüksekliği nedir?"] },
  { konu: "malzeme", urunler: ["blok-siyah"], cevap: "Siyah klasik blok topuklu modelimiz yumuşak suni deriden üretilmiştir.",
    sorular: ["Ayakkabının malzemesi nedir?", "Hakiki deri mi?", "Neyden yapılmış?", "Malzemesi ne?"] },
  { konu: "burun", urunler: BLOK, cevap: "Klasik blok topuklu modelimiz hafif köşeli ve geniş burunludur.",
    sorular: ["Ayakkabının burnu geniş mi?", "Burnu sivri mi?", "Burun yapısı nasıl?"] },
  { konu: "kumas-sert", urunler: ISILTILI, cevap: "Işıltılı kumaşımızın dokusu biraz serttir.",
    sorular: ["Işıltılı modelin kumaşı sert mi?", "Kumaşı yumuşak mı?", "Kumaş sert mi?"] },
  { konu: "ayni-kumas", urunler: ISILTILI, cevap: "Evet, ışıltılı takımlarımızda ayakkabı ve çanta aynı ışıltılı kumaşla kaplıdır.",
    sorular: ["Ayakkabı ve çanta aynı kumaştan mı?", "Çanta ile ayakkabı aynı mı?"] },
  { konu: "canta-dahil", urunler: TAKIM, cevap: "Takım olarak satışa sunulan ürünlerimizde çanta dahildir.",
    sorular: ["Çanta ürüne dahil mi?", "Çanta fiyata dahil mi?", "Çanta ayrı mı satılıyor?"] },
  { konu: "canta-olcu", urunler: ["gumus-takim"],
    cevap: "Gümüş ışıltılı takımımızın çantası 24,5 cm uzunluğunda, 13,5 cm yüksekliğinde ve 5 cm genişliğindedir.",
    sorular: ["Çantanın ölçüleri nedir?", "Çanta kaç cm?", "Çanta ne kadar büyük?"] },
  { konu: "kargo-sure",
    cevap: () => `Ürünlerimiz tahmini ${KARGOYA_VERILIS_IS_GUNU} iş günü içerisinde kargoya verilmektedir.`,
    sorular: ["Siparişim ne zaman kargoya verilir?", "Kargo ne zaman gelir?", "Kaç günde gönderilir?", "Ne zaman elime ulaşır?"] },
  { konu: "kargo-ucret", cevap: () => `Kargo ücretimiz ${KARGO_TL} TL'dir.`,
    sorular: ["Kargo ücreti ne kadar?", "Kargo ücretli mi?", "Kargo bedava mı?"] },
  { konu: "takip",
    cevap: "Sayfanın en altındaki \"Sipariş takibi\" bağlantısından ya da menüden, sipariş numaranız ve alışverişte kullandığınız e-posta ile siparişinizi sorgulayabilirsiniz.",
    sorular: ["Siparişimi nasıl takip edebilirim?", "Kargom nerede?", "Kargo takip numarası nerede?", "Siparişim nerede?"] },
  { konu: "stok", dinamik: "stok", cevap: "Ürün sayfasında numara seçerken stokta olan numaraları görebilirsiniz.",
    sorular: ["Numaram stokta var mı?", "Stokta var mı?", "38 numara var mı?", "Bu numara kaldı mı?"] },
]

// --- Eşleştirme ---------------------------------------------------------------------------------

const sade = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "")

// Aynı anlamdaki kelime kökleri tek kavrama indirgenir (kökün ilk 4 harfi).
const KAVRAM: Record<string, string> = {
  kali: "kalip", dar: "kalip", bol: "kalip", buyu: "kalip", kucu: "kalip", genis: "genis", gens: "genis",
  numa: "numara", bede: "numara", no: "numara",
  cm: "cm", sant: "cm", uzun: "cm", olcu: "olcu", olce: "olcu", olcm: "olcu",
  topu: "topuk", yuks: "yuksek", boyu: "yuksek",
  karg: "kargo", gond: "kargo", ulas: "kargo", gelir: "kargo", gun: "gun", gunde: "gun", zama: "gun",
  ucre: "ucret", beda: "ucret", para: "ucret",
  malz: "malzeme", deri: "malzeme", neyd: "malzeme", hakı: "malzeme", haki: "malzeme",
  kuma: "kumas", sert: "sert", yumu: "sert",
  cant: "canta", dahi: "dahil", ayri: "dahil",
  stok: "stok", var: "stok", kald: "stok", mevc: "stok",
  taki: "takip", nere: "takip", sorg: "takip",
  tara: "tarakli", burn: "burun", buru: "burun", sivr: "burun",
  ayak: "ayak", ayag: "ayak", arad: "arada", iki: "arada", aras: "arada",
  hang: "hangi", sece: "hangi", seci: "hangi", alma: "hangi", alay: "hangi",
  kend: "kendi", aynı: "ayni", ayni: "ayni",
}
const BOS = new Set(["mi", "mu", "mü", "mı", "ne", "bu", "bir", "ve", "ile", "icin", "da", "de", "ki", "kac", "nasil",
  "nedir", "olur", "olmali", "mi?", "ben", "benim", "acaba", "ya", "yada", "veya", "urun", "ayakkabi", "ayakkabinin", "model", "modelin",
  "merhaba", "lutfen", "tesekkurler", "size", "sizin", "siz", "ne kadar", "kadar", "yapmaliyim", "edebilirim", "alabilirim"])

export function kavramlar(metin: string): { kavram: Set<string>; sayilar: Set<string> } {
  const kavram = new Set<string>(), sayilar = new Set<string>()
  for (const ham of sade(metin).split(/[^a-z0-9]+/)) {
    if (!ham) continue
    if (/^\d+$/.test(ham)) { sayilar.add(ham); continue }
    if (BOS.has(ham)) continue
    const kok = ham.length > 4 ? ham.slice(0, 4) : ham
    kavram.add(KAVRAM[ham] ?? KAVRAM[kok] ?? kok)
  }
  return { kavram, sayilar }
}

// Soru ile örnek sorunun benzerliği: ortak kavramların, iki taraftaki kavramlara oranı (Dice).
function benzerlik(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0
  let ortak = 0
  for (const x of a) if (b.has(x)) ortak++
  return (2 * ortak) / (a.size + b.size)
}

export const ESIK = 0.6

export type Eslesme = { kayit: SssKaydi; puan: number }

export function enIyiEslesme(soru: string, kayitlar: SssKaydi[], baglam: Baglam): Eslesme[] {
  const q = kavramlar(soru)
  const sonuc: Eslesme[] = []
  for (const k of kayitlar) {
    if (baglam.handle && k.urunler && !k.urunler.includes(baglam.handle)) continue
    let puan = 0
    for (const ornek of k.sorular) {
      const o = kavramlar(ornek)
      // Sorudaki numara örnekte geçen numarayla aynı olmalı (36 sorulmuşken 40'ın cevabı verilmez).
      if (k.dinamik !== "stok" && o.sayilar.size && ![...o.sayilar].every((n) => q.sayilar.has(n))) continue
      if (k.dinamik !== "stok" && q.sayilar.size && o.sayilar.size && ![...q.sayilar].every((n) => o.sayilar.has(n))) continue
      const oK = k.dinamik === "stok" ? new Set([...o.kavram].filter((x) => x !== "numara")) : o.kavram
      const qK = k.dinamik === "stok" ? new Set([...q.kavram].filter((x) => x !== "numara")) : q.kavram
      puan = Math.max(puan, benzerlik(qK, oK))
    }
    if (puan >= ESIK) sonuc.push({ kayit: k, puan })
  }
  sonuc.sort((a, b) => b.puan - a.puan)
  if (!sonuc.length) return []
  // Aynı konudaki kayıtlar birlikte döner (ürün sayfası dışında kalıp gibi modele göre değişen bilgiler için).
  const en = sonuc[0]
  return sonuc.filter((s) => s.kayit.konu === en.kayit.konu && s.puan >= en.puan - 0.05)
}

// Numara + cm/ölçü sorusu, kesin kayıt yoksa tahmin edilmez (ör. 38: satıcı yanıtları 24 ve 25 cm diye çelişiyor).
export function olcuTahminiGerekir(soru: string) {
  const q = kavramlar(soru)
  return q.sayilar.size > 0 && (q.kavram.has("cm") || q.kavram.has("olcu"))
}

export const metin = (k: SssKaydi, b: Baglam) => (typeof k.cevap === "function" ? k.cevap(b) : k.cevap)
