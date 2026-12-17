import { NUMARALAR, type Kart, type Renk, type Kategori } from "./katalog-verisi"

const renkler = {
  siyah: { ad: "Siyah", kod: "SYH", slug: "siyah" },
  ten: { ad: "Ten", kod: "TEN", slug: "ten" },
  bordo: { ad: "Bordo", kod: "BRD", slug: "bordo" },
  kahve: { ad: "Kahve", kod: "KHV", slug: "kahve" },
  altin: { ad: "Altın", kod: "ALT", slug: "altin" },
  gumus: { ad: "Gümüş", kod: "GMS", slug: "gumus" },
}

const denemeFiyati = { klasik: 1499, stiletto: 1799, takim: 2999 }

function model(handle: string, ad: string, malzeme: string, renk: Renk, aile: string,
  kod: string, kategori: Kategori, topuk: "ince" | "blok" | "geometrik"): Kart {
  return {
    handle, ad, kod, model: aile, kategori, renk, fiyat: denemeFiyati[kategori], numaralar: NUMARALAR,
    seckiler: kategori === "klasik" ? (malzeme === "Simli" ? ["davet"] : ["gunluk", "ofis"]) : ["davet"],
    metadata: { topuk_tipi: topuk, topuk_cm: null, kalip: null, malzeme,
      icerik: kategori === "takim" ? "ayakkabi+canta" : "ayakkabi" },
  }
}

// Renk bağlantıları yalnız aynı model ve malzeme içinde kurulur.
export const STUDYO: Kart[] = [
  model("galvaniz-altin", "Galvaniz Topuklu Simli Stiletto", "Galvanizli", renkler.altin, "galvaniz", "GLV", "stiletto", "geometrik"),
  model("galvaniz-gumus", "Galvaniz Topuklu Simli Stiletto", "Galvanizli", renkler.gumus, "galvaniz", "GLV", "stiletto", "geometrik"),
  model("yan-acik-siyah", "Bilekten Bağlı Yanı Açık Stiletto", "Cilt", renkler.siyah, "yan-acik", "YAC", "stiletto", "ince"),
  model("yan-acik-ten", "Bilekten Bağlı Yanı Açık Stiletto", "Cilt", renkler.ten, "yan-acik", "YAC", "stiletto", "ince"),
  model("yan-acik-suet-siyah", "Bilekten Bağlı Yanı Açık Stiletto", "Süet", renkler.siyah, "yan-acik-suet", "YAS", "stiletto", "ince"),
  model("ince-bant-suet-siyah", "İnce Bant Detaylı Stiletto", "Süet", renkler.siyah, "ince-bant-suet", "IBS", "stiletto", "ince"),
  model("ince-bant-ten", "İnce Bant Detaylı Stiletto", "Cilt", renkler.ten, "ince-bant", "IBC", "stiletto", "ince"),
  model("ince-bant-siyah", "İnce Bant Detaylı Stiletto", "Cilt", renkler.siyah, "ince-bant", "IBC", "stiletto", "ince"),
  model("file-fiyonk-takim", "File Fiyonklu Çantalı Stiletto", "Cilt", renkler.siyah, "file-fiyonk", "FFY", "takim", "ince"),
  model("tasli-cilt-siyah", "Taş Tokalı Cilt Stiletto", "Cilt", renkler.siyah, "tasli-cilt", "TCS", "stiletto", "geometrik"),
  model("capraz-tas-siyah", "Çapraz Taş Bantlı Stiletto", "Süet", renkler.siyah, "capraz-tas-suet", "XTS", "stiletto", "geometrik"),
  model("capraz-tas-ten", "Çapraz Taş Bantlı Stiletto", "Cilt", renkler.ten, "capraz-tas-cilt", "XTC", "stiletto", "geometrik"),
  model("simli-sivri-ten", "Simli Sivri Burun Blok Topuklu", "Simli", renkler.ten, "simli-sivri", "SSV", "klasik", "blok"),
  model("simli-sivri-gumus", "Simli Sivri Burun Blok Topuklu", "Simli", renkler.gumus, "simli-sivri", "SSV", "klasik", "blok"),
  model("simli-sivri-gumus-takim", "Simli Sivri Burun Çantalı Takım", "Simli", renkler.gumus, "simli-sivri-takim", "SST", "takim", "blok"),
  model("kose-suet-siyah", "Köşeli Burun Süet Blok Topuklu", "Süet", renkler.siyah, "kose-suet", "KST", "klasik", "blok"),
  model("kose-rugan-bordo", "Köşeli Burun Rugan Blok Topuklu", "Rugan", renkler.bordo, "kose-rugan", "KRG", "klasik", "blok"),
  model("kose-rugan-kahve", "Köşeli Burun Rugan Blok Topuklu", "Rugan", renkler.kahve, "kose-rugan", "KRG", "klasik", "blok"),
  model("kose-rugan-siyah", "Köşeli Burun Rugan Blok Topuklu", "Rugan", renkler.siyah, "kose-rugan", "KRG", "klasik", "blok"),
  model("kose-rugan-ten", "Köşeli Burun Rugan Blok Topuklu", "Rugan", renkler.ten, "kose-rugan", "KRG", "klasik", "blok"),
  model("tasli-suet-siyah", "Taş Tokalı Süet Stiletto", "Süet", renkler.siyah, "tasli-suet", "TSS", "stiletto", "geometrik"),
]
