import { sizes, type Category, type Occasion, type Product } from "./shop.ts";

export const store = { brand: "WALK WOMEN", shipping: 4900 };

const pairViews = ["önden ve arkadan görünüm", "yan profil", "arkadan görünüm", "yakın plan"];
const setViews = [
  "ayakkabı ve zincirli çanta", "takımın üstten görünümü", "ayakkabı çifti",
  "ön ve arka görünüm", "dış profil", "iç profil", "zincirli çanta detayı",
];

export const studioViews: Record<string, number> = {
  "galvaniz-altin": 3,
  "galvaniz-gumus": 3,
  "yan-acik-siyah": 5,
  "yan-acik-ten": 4,
  "yan-acik-suet-siyah": 5,
  "ince-bant-suet-siyah": 4,
  "ince-bant-ten": 5,
  "ince-bant-siyah": 5,
  "file-fiyonk-takim": 4,
  "tasli-cilt-siyah": 2,
  "tasli-suet-siyah": 1,
  "capraz-tas-siyah": 5,
  "capraz-tas-ten": 5,
  "simli-sivri-ten": 4,
  "simli-sivri-gumus": 4,
  "simli-sivri-gumus-takim": 4,
  "kose-suet-siyah": 4,
  "kose-rugan-bordo": 4,
  "kose-rugan-kahve": 4,
  "kose-rugan-siyah": 4,
  "kose-rugan-ten": 4,
};

// Fotoğraflar orijinaldir ve vitrinde durur: public/urunler/<handle>/1.webp, 2.webp ...
export function photosFor(handle: string, family: string, name: string, color: string) {
  if (Object.hasOwn(studioViews, handle)) {
    return Array.from({ length: studioViews[handle] }, (_, i) => ({
      src: "/urunler/" + handle + "/" + (i + 1) + ".webp",
      fit: "contain" as const, alt: [color, name, "Görünüm " + (i + 1)].join(" · "),
    }));
  }
  const views = family === "takim" ? setViews
    : family === "stiletto-takim" ? [setViews[0], setViews[1], setViews[6]] : pairViews;
  return views.map((view, i) => ({
    src: "/urunler/" + handle + "/" + (i + 1) + ".webp",
    fit: view === "zincirli çanta detayı" ? "contain" as const : "cover" as const,
    alt: [color, name, view].join(" · "),
  }));
}

// Örnek ürünler yalnız otomatik testler içindir. Site, ürünleri backend'den (lib/backend.ts) alır.
type Details = Pick<Product, "heelCm" | "description" | "fitNote" | "bagNote" | "material" | "lengths">;

// Walk Women satıcı yanıtları (Trendyol 996534348 ve 889103295).
// Yalnızca eşleşen renklerin ölçülerini kullan. 38 için iki farklı yanıt var.
const classic: Details = {
  heelCm: 5,
  description: "Hafif köşeli, geniş burun parmaklara yer bırakır. Taraklı ayaklar için uygun olabilir. Ayağınız çok genişse ön kısım sıkabilir.",
  fitNote: "Kalıbı hafif geniştir. Genellikle kendi numaranızı öneririz.",
};
const glitter: Details = {
  heelCm: 5,
  description: "Hafif köşeli burun ve blok topuk, çantayla aynı ışıltılı kumaşla kaplıdır. Kumaşın dokusu biraz serttir.",
  fitNote: "Tam kalıptır. Kendi numaranızı öneririz. Ayağınız genişse sipariş öncesinde burun genişliğini bize sorabilirsiniz.",
};
const heart = { description: "Sivri burunlu modelin ön bandında altın tonlu halkalar ve ayakkabıyla aynı renkte kalp tokası bulunur." };
const envelope = { description: "Sivri burunlu, ince topuklu ayakkabıyı zarf kapaklı bir çanta tamamlar." };

const details: Record<string, Details> = {
  "blok-siyah": { ...classic, material: "Yumuşak suni deri", lengths: { 36: 23.5, 40: 26.5 } },
  "blok-krem": { ...classic, material: "Cilt" },
  "gumus-takim": { ...glitter, material: "Simli", bagNote: "Çantanın uzunluğu 24,5 cm, yüksekliği 13,5 cm, genişliği 5 cm’dir." },
  "sampanya-takim": { ...glitter, material: "Simli" },
  "antrasit-takim": { ...glitter, material: "Simli" },
  "kalp-krem": heart,
  "kalp-siyah": heart,
  "krem-stiletto-takim": { ...envelope, material: "Cilt" },
  "siyah-stiletto-takim": { ...envelope, material: "Cilt" },
  "sivri-kahve": { description: "Sade, sivri burunlu modelin ince topuğu tabana doğru hafifçe genişler." },
};

export function productDetails(handle: string, source?: {
  topuk_cm?: number | null; aciklama?: string | null; kalip?: string | null; malzeme?: string | null;
}): Details {
  const info = details[handle] ?? {};
  const height = source?.topuk_cm;
  return {
    ...info,
    heelCm: height != null && Number.isFinite(height) && height >= 0 ? height : info.heelCm,
    description: source?.aciklama?.trim() || info.description,
    fitNote: source?.kalip?.trim() || info.fitNote,
    material: source?.malzeme?.trim() || info.material,
  };
}

function model(
  handle: string, name: string, category: Category, color: string, family: string,
  priceTL: number, shape: string, occasions: Occasion[], stock: number[],
): Product {
  return {
    ...productDetails(handle),
    handle, name, category, color, family, shape, occasions, price: priceTL * 100, tone: "#f8f6f4",
    // Stok dizileri 35-41 aralığıyla yazıldı; mağazada 35 ve 41 yok (2026-12-17).
    variants: sizes.map(size => ({
      id: handle + "-" + size, size, stock: stock[size - 35] ?? 0,
    })),
    photos: photosFor(handle, family, name, color),
  };
}

export const products: Product[] = [
  model("kalp-krem", "Kalp Tokalı Stiletto", "Stiletto", "Krem", "kalp",
    1490, "İnce topuk", ["Davet", "Ofis"], [0, 3, 1, 2, 0, 1, 0]),
  model("siyah-stiletto-takim", "Siyah Stiletto Çanta Takımı", "Çantalı takımlar", "Siyah", "stiletto-takim",
    2999, "İnce topuk", ["Davet"], [3, 3, 3, 3, 3, 3, 3]),
  model("krem-stiletto-takim", "Krem Stiletto Çanta Takımı", "Çantalı takımlar", "Krem", "stiletto-takim",
    2999, "İnce topuk", ["Davet"], [3, 3, 3, 3, 3, 3, 3]),
  model("sampanya-takim", "Şampanya Çantalı Takım", "Çantalı takımlar", "Şampanya", "takim",
    1890, "Blok topuk", ["Davet"], [1, 2, 2, 3, 2, 0, 0]),
  model("sivri-kahve", "Sivri Burun Stiletto", "Stiletto", "Kahve", "sivri",
    1390, "İnce topuk", ["Ofis", "Davet"], [0, 2, 2, 0, 2, 2, 1]),
  model("gumus-takim", "Gümüş Çantalı Takım", "Çantalı takımlar", "Gümüş", "takim",
    1890, "Blok topuk", ["Davet"], [0, 3, 1, 2, 2, 2, 0]),
  model("blok-siyah", "Klasik Blok Topuklu", "Klasik", "Siyah", "blok",
    1190, "Blok topuk", ["Günlük", "Ofis"], [1, 2, 1, 3, 1, 2, 1]),
  model("blok-krem", "Klasik Blok Topuklu", "Klasik", "Krem", "blok",
    1190, "Blok topuk", ["Günlük", "Ofis"], [0, 1, 1, 2, 3, 1, 0]),
  model("kalp-siyah", "Kalp Tokalı Stiletto", "Stiletto", "Siyah", "kalp",
    1490, "İnce topuk", ["Davet", "Ofis"], [1, 2, 3, 0, 3, 1, 0]),
  model("antrasit-takim", "Antrasit Çantalı Takım", "Çantalı takımlar", "Antrasit", "takim",
    1890, "Blok topuk", ["Davet"], [0, 1, 3, 1, 2, 1, 1]),
];

// Match the build list exactly. New panel uploads keep their original URLs.
export const studioSources = new Set([
  ...products.flatMap(p => p.photos),
  ...Object.keys(studioViews).flatMap(handle => photosFor(handle, "", "", "")),
].map(photo => photo.src));
