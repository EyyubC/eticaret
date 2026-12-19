// Yerel backend (Medusa) bağlantısı. Backend tutarları TL sayısıdır; vitrin kuruş tam sayı kullanır.
// TL → kuruş dönüşümü yalnız bu dosyada yapılır. Backend'e fiyat gönderilmez: yalnız varyant kimliği ve adet.
import { DeliveryError, validateDelivery, type Delivery } from "./delivery.ts";
import { photosFor, productDetails } from "./catalog.ts";
import type { Campaign, CartItem, Category, Occasion, Product } from "./shop.ts";

export const kurus = (tl: number) => Math.round(Number(tl) * 100);

type KatalogVaryant = { id: string; sku: string; numara: string; stok: number; fiyat: number | null; indirimsiz_fiyat?: number | null };
export type KatalogUrun = {
  handle: string; ad: string; model: string; kategori: string;
  renk: { ad: string; slug: string }; seckiler: string[]; topuk_tipi: string | null;
  fiyat: { en_az: number | null; indirimsiz?: number | null }; varyantlar: KatalogVaryant[];
  gorseller?: string[];
  kampanya?: { ad: string; adres: string; bitis: string; oran: number; rozet: boolean; numaralar?: string[] | null } | null;
  topuk_cm?: number | null; aciklama?: string | null; kalip?: string | null; malzeme?: string | null;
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
      ...productDetails(u.handle, u),
      handle: u.handle, name: u.ad, category, color, family, tone: "#f8f6f4",
      occasions: u.seckiler.map(s => seckiler[s]).filter(Boolean),
      shape: topuklar[u.topuk_tipi ?? ""] ?? (u.topuk_tipi ?? ""),
      price: kurus(u.fiyat.en_az),
      variants: u.varyantlar
        .map(v => ({ id: v.id, size: Number(v.numara), stock: v.fiyat == null ? 0 : Math.max(0, v.stok), ...varyantFiyati(v, u) }))
        .sort((a, b) => a.size - b.size),
      photos: u.gorseller?.length
        ? u.gorseller.map((src, i) => ({ src, alt: [color, u.ad, `${i + 1}. fotoğraf`].join(" · "), fit: "cover" }))
        : photosFor(u.handle, family, u.ad, color),
      shipDays: u.kargoya_verilis_is_gunu,
      ...(u.fiyat.indirimsiz != null && u.fiyat.indirimsiz > u.fiyat.en_az ? { compareAt: kurus(u.fiyat.indirimsiz) } : {}),
      ...(u.kampanya ? { campaign: kampanyaCevir(u.kampanya) } : {}),
    });
  }
  const yer = (h: string) => { const i = sira.indexOf(h); return i < 0 ? sira.length : i; };
  return sonuc.sort((a, b) => yer(a.handle) - yer(b.handle));
}

type Ayar = { backend: string; publishable_key: string; region_id: string };
let ayarSozu: Promise<Ayar> | null = null;
export function ayar() {
  ayarSozu ??= fetch("/api/ayar").then(async r => {
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.hata ?? "Mağaza ayarı okunamadı");
    return r.json();
  });
  ayarSozu.catch(() => { ayarSozu = null; });
  return ayarSozu;
}

export class BackendHatasi extends Error {
  durum: number;
  alanlar?: Record<string, string>;
  constructor(message: string, durum: number, alanlar?: Record<string, string>) {
    super(message);
    this.durum = durum;
    this.alanlar = alanlar;
  }
}

export async function istek<T>(yol: string, govde?: unknown): Promise<T> {
  const a = await ayar();
  const r = await fetch(a.backend + yol, {
    method: govde === undefined ? "GET" : "POST",
    headers: { "x-publishable-api-key": a.publishable_key, "content-type": "application/json" },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok && j?.kod === "musteri_bilgisi" && j.alanlar) throw new DeliveryError(j.alanlar);
  if (!r.ok) throw new BackendHatasi(j.message ?? "Mağaza sunucusu yanıt vermedi", r.status, j.alanlar);
  return j as T;
}

const kampanyaCevir = (k: NonNullable<KatalogUrun["kampanya"]>): Campaign =>
  ({ name: k.ad, slug: k.adres, endsAt: k.bitis, rate: k.oran, badge: k.rozet,
    ...(k.numaralar?.length ? { sizes: k.numaralar.map(Number) } : {}) });

// Numaraya özel kampanyada numaraların fiyatı farklıdır; aynıysa ürün fiyatı kullanılır.
function varyantFiyati(v: KatalogVaryant, u: KatalogUrun): { price?: number; compareAt?: number } {
  if (v.fiyat == null || v.fiyat === u.fiyat.en_az) return {};
  return { price: kurus(v.fiyat), ...(v.indirimsiz_fiyat != null && v.indirimsiz_fiyat > v.fiyat ? { compareAt: kurus(v.indirimsiz_fiyat) } : {}) };
}

// Yayındaki kampanyalar (ana sayfa şeridi) ve tek kampanya sayfası. Fiyatlar katalogdan gelir.
export type CampaignInfo = { name: string; slug: string; description: string | null; endsAt: string;
  strip: boolean; countdown: boolean; badge: boolean; handles?: string[] };
type VitrinKampanya = { ad: string; adres: string; aciklama: string | null; bitis: string;
  serit: boolean; geri_sayim: boolean; rozet: boolean; urunler?: string[] };
const kampanyaBilgisi = (k: VitrinKampanya): CampaignInfo => ({ name: k.ad, slug: k.adres, description: k.aciklama,
  endsAt: k.bitis, strip: k.serit, countdown: k.geri_sayim, badge: k.rozet, handles: k.urunler });

export async function kampanyalarGetir() {
  return (await istek<{ kampanyalar: VitrinKampanya[] }>("/store/kampanyalar")).kampanyalar.map(kampanyaBilgisi);
}
export async function kampanyaGetir(adres: string) {
  return kampanyaBilgisi((await istek<{ kampanya: VitrinKampanya }>("/store/kampanyalar/" + encodeURIComponent(adres))).kampanya);
}

export async function katalogGetir() {
  const j = await istek<{ urunler: KatalogUrun[] }>("/store/katalog");
  return urunlereCevir(j.urunler);
}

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
export async function sepetHazirla(items: CartItem[], delivery: Delivery, member = false): Promise<Sepet> {
  const { values, errors } = validateDelivery(delivery);
  if (Object.keys(errors).length) throw new Error("Teslimat bilgilerini kontrol et.");
  const a = await ayar();
  const { cart } = await istek<{ cart: MedusaSepet }>("/store/carts",
    { region_id: a.region_id });
  if (member) await accountRequest("sepet", {}, undefined, cart.id);
  await istek(`/store/carts/${cart.id}/musteri`, values);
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

// Ödeme yalnız kartla (havale/EFT 2026-12-15 kararıyla kaldırıldı).
// Sağlayıcıyı sunucu söyler: PayTR mağaza bilgileri panelden girilince "paytr", girilmeden "deneme" (benzetim bankası).
export type OdemeYontemi = { saglayici: "paytr" | "deneme"; provider_id: string; test_modu: boolean };
export function odemeYontemi() {
  return istek<OdemeYontemi>("/store/odeme-yontemi");
}

// paytr: PayTR ödeme formu sayfa içinde (iframe) açılır. deneme: benzetim bankası yeni sekmede açılır.
export type OdemeBaslangici = { tur: "paytr" | "deneme"; odemeSayfasi: string; test: boolean };

// Ödeme adımındaki onay kutusu (T-CL-026): onay sunucuda sepete (ve siparişe) sürüm, saat ve tutarla kaydedilir.
// Sunucu bu kayıt olmadan ödeme oturumu açmaz.
export const sozlesmeOnayla = (sepetId: string) =>
  istek(`/store/carts/${sepetId}/sozlesme-onayi`, { belgeler: ["on-bilgilendirme", "mesafeli-satis"] });

export async function odemeBaslat(sepetId: string): Promise<OdemeBaslangici> {
  const { uygun } = await istek<{ uygun: boolean }>(`/store/carts/${sepetId}/kontrol`, {});
  if (!uygun) throw new Error("Sepetteki bir üründe stok veya fiyat değişti. Sepete dönüp tekrar dene.");
  const yontem = await odemeYontemi();
  const { payment_collection } = await istek<{ payment_collection: { id: string } }>("/store/payment-collections", { cart_id: sepetId });
  const provider = yontem.provider_id;
  const r = await istek<{ payment_collection: { payment_sessions: { provider_id: string; data: Record<string, string> }[] } }>(
    `/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: provider });
  const oturum = r.payment_collection.payment_sessions.find(s => s.provider_id === provider);
  if (!oturum) throw new Error("Ödeme başlatılamadı");
  if (yontem.saglayici === "paytr") return { tur: "paytr", odemeSayfasi: oturum.data.iframe_url, test: yontem.test_modu };
  return { tur: "deneme", odemeSayfasi: oturum.data.paymentPageUrl, test: true };
}

export type OdemeDurumu = {
  durum: "bekliyor" | "onaylandi" | "incelemede" | "iade" | "hata";
  siparis: { no: number | null; toplam: number } | null;
};

export function odemeDurumu(sepetId: string) {
  return istek<OdemeDurumu>(`/store/carts/${sepetId}/odeme-durumu`);
}

export type Member = { ad: string; soyad: string; telefon: string | null; eposta: string;
  eposta_dogrulandi: boolean; bagli_olmayan_siparis: number };

export async function accountRequest<T = unknown>(op: string, body = {}, key?: string, id?: string): Promise<T> {
  const r = await fetch("/api/hesap", {
    method: "POST", headers: { "content-type": "application/json", "x-ww": "1" },
    body: JSON.stringify({ op, body, key, id }),
  });
  const data = await r.json();
  if (!r.ok) {
    const fields = data.alanlar;
    const message = r.status >= 500 ? "Mağazaya ulaşılamadı. Lütfen tekrar dene."
      : op === "giris" ? "E-posta veya şifre yanlış."
      : op === "yenile" || op === "dogrula" ? "Bağlantı geçersiz veya süresi dolmuş. Yeni bir bağlantı iste."
      : r.status === 401 ? "Oturumun sona erdi. Lütfen tekrar giriş yap."
      : op === "gonder" ? "Tekrar göndermek için bir dakika bekle."
      : fields?.eposta === "kayitli" ? "Bu e-posta kayıtlı. Giriş yapabilir veya şifreni yenileyebilirsin."
      : fields?.handle === "sinir" ? "En fazla 200 favori ekleyebilirsin."
      : fields?.phone || fields?.telefon ? "Telefon numaranı alan koduyla birlikte kontrol et."
      : "Bilgilerini kontrol edip tekrar dene.";
    throw new BackendHatasi(message, r.status, fields);
  }
  if (typeof window !== "undefined" && ["giris", "cikis", "yenile"].includes(op)) {
    window.dispatchEvent(new Event("ww-session"));
    try { localStorage.setItem("ww-session-change", String(Date.now())); } catch { /* Bu sekme güncellendi. */ }
  }
  return data;
}

export async function currentMember(): Promise<Member | null> {
  try { return (await accountRequest<{ hesap: Member }>("hesap")).hesap; }
  catch (e) { if (e instanceof BackendHatasi && e.durum === 401) return null; throw e; }
}
