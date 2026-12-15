import { sizes, type Category, type Occasion, type Product } from "./shop.ts";

export const store = { brand: "WALK WOMEN", shipping: 4900 };

const pairViews = ["önden ve arkadan görünüm", "yan profil", "arkadan görünüm", "yakın plan"];
const setViews = [
  "ayakkabı ve zincirli çanta", "takımın üstten görünümü", "ayakkabı çifti",
  "ön ve arka görünüm", "dış profil", "iç profil", "zincirli çanta detayı",
];

// The photos are originals. Prices in TL and stock per size are for local testing only.
function model(
  handle: string, name: string, category: Category, color: string, family: string,
  priceTL: number, shape: string, occasions: Occasion[], stock: number[],
  views = pairViews,
): Product {
  return {
    handle, name, category, color, family, shape, occasions, price: priceTL * 100, tone: "#f8f6f4",
    variants: sizes.map((size, index) => ({
      id: handle + "-" + size, size, stock: stock[index] ?? 0,
    })),
    photos: views.map((view, i) => ({
      src: "/urunler/" + handle + "/" + (i + 1) + ".webp",
      fit: family === "tas" || view === "zincirli çanta detayı" ? "contain" : "cover",
      alt: [color, name, view].join(" · "),
    })),
  };
}

export const products: Product[] = [
  model("kalp-krem", "Kalp Tokalı Stiletto", "Stiletto", "Krem", "kalp",
    1490, "İnce topuk", ["Davet", "Ofis"], [0, 3, 1, 2, 0, 1, 0]),
  model("tas-tokali-siyah", "Taş Tokalı Topuklu", "Stiletto", "Siyah", "tas",
    1590, "Geometrik topuk", ["Davet"], [1, 2, 3, 1, 2, 1, 0],
    ["çapraz açı", "yan profil", "ayakkabı çifti", "toka detayı"]),
  model("sampanya-takim", "Şampanya Çantalı Takım", "Çantalı takımlar", "Şampanya", "takim",
    1890, "Blok topuk", ["Davet"], [1, 2, 2, 3, 2, 0, 0], setViews),
  model("sivri-kahve", "Sivri Burun Stiletto", "Stiletto", "Kahve", "sivri",
    1390, "İnce topuk", ["Ofis", "Davet"], [0, 2, 2, 0, 2, 2, 1]),
  model("gumus-takim", "Gümüş Çantalı Takım", "Çantalı takımlar", "Gümüş", "takim",
    1890, "Blok topuk", ["Davet"], [0, 3, 1, 2, 2, 2, 0], setViews),
  model("blok-siyah", "Klasik Blok Topuklu", "Klasik", "Siyah", "blok",
    1190, "Blok topuk", ["Günlük", "Ofis"], [1, 2, 1, 3, 1, 2, 1]),
  model("blok-krem", "Klasik Blok Topuklu", "Klasik", "Krem", "blok",
    1190, "Blok topuk", ["Günlük", "Ofis"], [0, 1, 1, 2, 3, 1, 0]),
  model("kalp-siyah", "Kalp Tokalı Stiletto", "Stiletto", "Siyah", "kalp",
    1490, "İnce topuk", ["Davet", "Ofis"], [1, 2, 3, 0, 3, 1, 0]),
  model("antrasit-takim", "Antrasit Çantalı Takım", "Çantalı takımlar", "Antrasit", "takim",
    1890, "Blok topuk", ["Davet"], [0, 1, 3, 1, 2, 1, 1], setViews),
];
