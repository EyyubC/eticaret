// Yerel backend (Medusa) bağlantısı. Backend tutarları TL sayısıdır; vitrin kuruş tam sayı kullanır.
// TL → kuruş dönüşümü yalnız bu dosyada yapılır. Backend'e fiyat gönderilmez: yalnız varyant kimliği ve adet.
import { photosFor } from "./catalog.ts";
import type { CartItem, Category, Occasion, Product } from "./shop.ts";

export const kurus = (tl: number) => Math.round(Number(tl) * 100);

type KatalogVaryant = { id: string; sku: string; numara: string; stok: number; fiyat: number | null };
export type KatalogUrun = {
  handle: string; ad: string; model: string; kategori: string;
  renk: { ad: string; slug: string }; seckiler: string[]; topuk_tipi: string | null;
  fiyat: { en_az: number | null }; varyantlar: KatalogVaryant[];
  kargoya_verilis_is_gunu?: number;
};

const kategoriler: Record<string, Category> = { klasik: "Klasik", stiletto: "Stiletto", takim: "Çantalı takımlar" };
const seckiler: Record<string, Occasion> = { gunluk: "Günlük", ofis: "Ofis", davet: "Davet" };
const topuklar: Record<string, string> = { blok: "Blok topuk", ince: "İnce topuk", geometrik: "Geometrik topuk" };
// Vitrinin önerilen sırası. Listede olmayan yeni kartlar sona eklenir.
const sira = ["kalp-krem", "siyah-stiletto-takim", "krem-stiletto-takim", "sampanya-takim", "sivri-kahve", "gumus-takim",
  "blok-siyah", "blok-krem", "kalp-siyah", "antrasit-takim"];

export function urunlereCevir(urunler: KatalogUrun[]): Product[] {
  const sonuc: Product[] = [];
  for (const u of urunler) {
    if (u.handle === "tas-tokali-siyah") continue;
    const category = kategoriler[u.kategori];
    if (!category || u.fiyat.en_az == null) continue; // fiyatı olmayan kart satılmaz
    const color = u.renk.ad;
    const family = u.model;
    sonuc.push({
      handle: u.handle, name: u.ad, category, color, family, tone: "#f8f6f4",
      occasions: u.seckiler.map(s => seckiler[s]).filter(Boolean),
      shape: topuklar[u.topuk_tipi ?? ""] ?? (u.topuk_tipi ?? ""),
      price: kurus(u.fiyat.en_az),
      variants: u.varyantlar
        .map(v => ({ id: v.id, size: Number(v.numara), stock: v.fiyat == null ? 0 : Math.max(0, v.stok) }))
        .sort((a, b) => a.size - b.size),
      photos: photosFor(u.handle, family, u.ad, color),
      shipDays: u.kargoya_verilis_is_gunu,
    });
  }
  const yer = (h: string) => { const i = sira.indexOf(h); return i < 0 ? sira.length : i; };
  return sonuc.sort((a, b) => yer(a.handle) - yer(b.handle));
}

type Ayar = { backend: string; publishable_key: string; region_id: string };
let ayarSozu: Promise<Ayar> | null = null;
function ayar() {
  ayarSozu ??= fetch("/api/ayar").then(async r => {
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.hata ?? "Mağaza ayarı okunamadı");
    return r.json();
  });
  ayarSozu.catch(() => { ayarSozu = null; });
  return ayarSozu;
}

export class BackendHatasi extends Error {
  durum: number;
  constructor(message: string, durum: number) { super(message); this.durum = durum; }
}

async function istek<T>(yol: string, govde?: unknown): Promise<T> {
  const a = await ayar();
  const r = await fetch(a.backend + yol, {
    method: govde === undefined ? "GET" : "POST",
    headers: { "x-publishable-api-key": a.publishable_key, "content-type": "application/json" },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new BackendHatasi(j.message ?? "Mağaza sunucusu yanıt vermedi", r.status);
  return j as T;
}

export async function katalogGetir() {
  const j = await istek<{ urunler: KatalogUrun[] }>("/store/katalog");
  return urunlereCevir(j.urunler);
}

// Örnek teslimat bilgisi. Gerçek müşteri verisi toplanmaz.
const ornekAdres = {
  first_name: "Deneme", last_name: "Müşteri", address_1: "Deneme Mahallesi, Örnek Sokak No. 1",
  city: "İzmir", province: "Konak", country_code: "tr", postal_code: "35000", phone: "05000000000",
};

export type Satir = { variant_id: string; quantity: number; unit_price: number };
export type Sorun = { variant_id: string; durum: string; mevcut: number | null };
export type Sepet = {
  id: string; satirlar: Satir[]; ara_toplam: number; kargo: number; toplam: number;
  uygun: boolean; sorunlar: Sorun[];
};

type MedusaSepet = {
  id: string; item_total: number; shipping_total: number; total: number;
  items: { variant_id: string; quantity: number; unit_price: number }[];
};

function sepetCevir(c: MedusaSepet, kontrol?: { uygun: boolean; satirlar: { variant_id: string; durum: string; mevcut: number | null }[] }): Sepet {
  return {
    id: c.id,
    satirlar: c.items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity, unit_price: kurus(i.unit_price) })),
    ara_toplam: kurus(c.item_total), kargo: kurus(c.shipping_total), toplam: kurus(c.total),
    uygun: kontrol?.uygun ?? false,
    sorunlar: (kontrol?.satirlar ?? []).filter(s => s.durum !== "ok")
      .map(s => ({ variant_id: s.variant_id, durum: s.durum, mevcut: s.mevcut })),
  };
}

// Her ödeme denemesi için yeni bir Medusa sepeti açılır. "Hemen al" bu yüzden asıl sepete karışmaz.
export async function sepetHazirla(items: CartItem[]): Promise<Sepet> {
  const a = await ayar();
  const { cart } = await istek<{ cart: MedusaSepet }>("/store/carts",
    { region_id: a.region_id, email: "misafir@ornek.test", shipping_address: ornekAdres, billing_address: ornekAdres });
  const sorunlar: Sorun[] = [];
  for (const item of items) {
    try {
      await istek(`/store/carts/${cart.id}/line-items`, { variant_id: item.variantId, quantity: item.quantity });
    } catch (e) {
      if (!(e instanceof BackendHatasi) || e.durum >= 500) throw e;
      sorunlar.push({ variant_id: item.variantId, durum: "stok_yetersiz", mevcut: null });
    }
  }
  const { shipping_options } = await istek<{ shipping_options: { id: string }[] }>(`/store/shipping-options?cart_id=${cart.id}`);
  if (!shipping_options.length) throw new Error("Kargo seçeneği bulunamadı");
  const { cart: son } = await istek<{ cart: MedusaSepet }>(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id });
  const kontrol = await istek<{ uygun: boolean; satirlar: { variant_id: string; durum: string; mevcut: number | null }[] }>(`/store/carts/${cart.id}/kontrol`, {});
  const sepet = sepetCevir(son, kontrol);
  if (sorunlar.length) { sepet.uygun = false; sepet.sorunlar.push(...sorunlar); }
  return sepet;
}

export type Yontem = "card" | "transfer";
const saglayicilar: Record<Yontem, string> = { card: "pp_iyzico-sim_iyzico-sim", transfer: "pp_havale-sim_havale-sim" };

export async function odemeBaslat(sepetId: string, yontem: Yontem) {
  const { uygun } = await istek<{ uygun: boolean }>(`/store/carts/${sepetId}/kontrol`, {});
  if (!uygun) throw new Error("Sepetteki bir üründe stok veya fiyat değişti. Sepete dönüp tekrar dene.");
  const { payment_collection } = await istek<{ payment_collection: { id: string } }>("/store/payment-collections", { cart_id: sepetId });
  const provider = saglayicilar[yontem];
  const r = await istek<{ payment_collection: { payment_sessions: { provider_id: string; data: Record<string, string> }[] } }>(
    `/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: provider });
  const oturum = r.payment_collection.payment_sessions.find(s => s.provider_id === provider);
  if (!oturum) throw new Error("Ödeme başlatılamadı");
  if (yontem === "card") return { odemeSayfasi: oturum.data.paymentPageUrl };
  // Havalede sipariş "ödeme bekleniyor" olarak hemen oluşur.
  const tamam = await istek<{ type: string; error?: { message?: string } }>(`/store/carts/${sepetId}/complete`, {});
  if (tamam.type !== "order") throw new Error(tamam.error?.message ?? "Sipariş oluşturulamadı");
  return { odemeSayfasi: null };
}

export type OdemeDurumu = {
  durum: "bekliyor" | "onaylandi" | "suresi_doldu" | "incelemede" | "iade" | "hata";
  siparis: { no: number | null; toplam: number } | null;
  havale?: { alici: string; iban: string; tutar: number; referans: string; son_odeme: string; deneme_sayfasi: string | null };
};

export function odemeDurumu(sepetId: string) {
  return istek<OdemeDurumu>(`/store/carts/${sepetId}/odeme-durumu`);
}
