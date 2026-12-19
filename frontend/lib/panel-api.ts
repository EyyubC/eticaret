import { ayar, istek } from "./backend";

// Mağaza paneli için yönetici istekleri. Giriş anahtarı (JWT) yalnız bu tarayıcıda saklanır.
const anahtarYeri = "walk-women:panel:v1";

export class PanelHatasi extends Error {
  durum: number;
  constructor(message: string, durum: number) { super(message); this.durum = durum; }
}

export function oturum(): string | null {
  try { return localStorage.getItem(anahtarYeri); } catch { return null; }
}
export function cikis() {
  try { localStorage.removeItem(anahtarYeri); } catch { /* yok say */ }
}

export async function kuruluMu() {
  return (await istek<{ kurulu: boolean }>("/store/panel-kurulum")).kurulu;
}
export async function ilkKurulum(eposta: string, sifre: string) {
  // Yayındaki sunucu ilk kurulumda /panel?kod=... bağlantısındaki kodu ister.
  const kod = new URLSearchParams(window.location.search).get("kod") ?? undefined;
  await istek("/store/panel-kurulum", { eposta, sifre, kod });
  await giris(eposta, sifre);
}

export async function giris(eposta: string, sifre: string) {
  const a = await ayar();
  const r = await fetch(a.backend + "/auth/user/emailpass", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: eposta, password: sifre }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.token) throw new PanelHatasi(r.status === 401 ? "E-posta veya şifre yanlış" : j.message ?? "Giriş yapılamadı", r.status);
  localStorage.setItem(anahtarYeri, j.token);
}

export async function yonetim<T>(yol: string, govde?: unknown): Promise<T> {
  const a = await ayar();
  const r = await fetch(a.backend + "/admin/panel" + yol, {
    method: govde === undefined ? "GET" : "POST",
    headers: { authorization: "Bearer " + (oturum() ?? ""), "content-type": "application/json" },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { cikis(); throw new PanelHatasi("Oturum süresi doldu, yeniden giriş yap", 401); }
  if (!r.ok) throw new PanelHatasi(j.message ?? "Mağaza sunucusu yanıt vermedi", r.status);
  return j as T;
}

export type Asama = "yeni" | "hazirlaniyor" | "kargoda" | "teslim" | "iptal";
export type SiparisOzeti = {
  id: string; no: number; asama: Asama; tarih: string; musteri: string; sehir: string | null; toplam: number;
  urunler: { ad: string; secenek: string; sku: string; adet: number; birim_fiyat: number; handle: string | null; gorsel?: string | null }[];
  takip_no: string | null; son_kargo_tarihi: string; gecikiyor: boolean;
  deneme?: boolean; iade_tutari?: number;
};
export type SiparisDetayi = SiparisOzeti & {
  eposta: string; ara_toplam: number; kargo: number; takip_linki: string | null;
  adres: { ad: string; telefon: string | null; satir: string; ilce: string | null; il: string | null; posta_kodu: string | null };
  gecmis: { onay: string | null; kargo: string | null; teslim: string | null; iptal: string | null };
  sozlesme_onayi?: { surum: string; zaman: string; belgeler: string[] } | null;
};
export type Ozet = {
  sayilar: { yeni: number; hazirlaniyor: number; kargoda: number; bekleyen_soru: number; bekleyen_yorum?: number; bekleyen_iade?: number };
  satis: { bugun: number; hafta: number; ay: number; bugun_adet: number; deneme_ay?: number };
  dikkat: { id: string; no: number; son_kargo_tarihi: string; musteri: string }[];
};
export type UrunDurumu = "satista" | "taslak" | "arsiv";
export type Kategori = "klasik" | "stiletto" | "takim";
export type PanelUrun = {
  id: string; ad: string; handle: string; yayinda: boolean; durum: UrunDurumu; fiyat: number | null;
  numaralar: { variant_id: string; numara: string; stok: number; acik: boolean }[];
  baslik: string; renk: string | null; aciklama: string | null;
  gorsel: string | null; gorseller: string[]; // panelden yüklenen fotoğraflar; boşsa vitrin klasöründekiler
  kategori: Kategori | null; seckiler: string[]; topuk_tipi: string | null; topuk_cm: number | null;
  kalip: string | null; malzeme: string | null; model: string | null;
};
export const URUN_DURUMU: Record<UrunDurumu, string> = { satista: "Satışta", taslak: "Yayında değil", arsiv: "Arşiv" };
// Listede ve siparişte gösterilecek kapak fotoğrafı.
export const kapak = (u: { gorsel?: string | null; handle: string }) => u.gorsel || `/urunler/${u.handle}/1.webp`;

// Fotoğrafları telefonda küçültür (uzun kenar en çok 1600 px, WEBP) ve sunucuya yükler; sırayla adreslerini döner.
export async function fotografYukle(dosyalar: File[]): Promise<string[]> {
  const veriler = [];
  for (const f of dosyalar) veriler.push({ veri: await kucult(f) });
  return (await yonetim<{ gorseller: string[] }>("/fotograflar", { dosyalar: veriler })).gorseller;
}

async function kucult(dosya: File, enCok = 1600): Promise<string> {
  let resim: ImageBitmap;
  try { resim = await createImageBitmap(dosya); }
  catch { throw new PanelHatasi(`"${dosya.name}" açılamadı. JPG, PNG veya WEBP fotoğraf seç.`, 400); }
  const oran = Math.min(1, enCok / Math.max(resim.width, resim.height));
  const tuval = document.createElement("canvas");
  tuval.width = Math.round(resim.width * oran);
  tuval.height = Math.round(resim.height * oran);
  tuval.getContext("2d")!.drawImage(resim, 0, 0, tuval.width, tuval.height);
  resim.close();
  const webp = tuval.toDataURL("image/webp", 0.86);
  return webp.startsWith("data:image/webp") ? webp : tuval.toDataURL("image/jpeg", 0.88); // WEBP yazamayan eski tarayıcılar
}
export type Soru = {
  id: string; urun_handle: string; urun_adi: string; ad: string | null; soru: string;
  cevap: string | null; durum: "bekliyor" | "cevaplandi" | "gizli"; created_at: string;
  sss: boolean; // cevap o ürünün otomatik yanıtlarına eklendi mi
};

export type PanelYorum = {
  id: string; urun_handle: string; urun_adi: string; ad: string; numara: string | null; puan: number;
  metin: string | null; kalip: "dar" | "tam" | "genis" | null; durum: "bekliyor" | "yayinda" | "gizli";
  satici_yaniti: string | null; created_at: string; updated_at: string;
};

export const tl = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " TL";
export const tarih = (t: string) => new Date(t).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
export const ASAMA_ADI: Record<Asama, string> = {
  yeni: "Yeni", hazirlaniyor: "Hazırlanıyor", kargoda: "Kargoda", teslim: "Teslim edildi", iptal: "İptal",
};

// Kampanyalar (T-CL-011). Tutarlar TL.
export async function yonetimSil(yol: string) {
  const a = await ayar();
  const r = await fetch(a.backend + "/admin/panel" + yol, { method: "DELETE", headers: { authorization: "Bearer " + (oturum() ?? "") } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { cikis(); throw new PanelHatasi("Oturum süresi doldu, yeniden giriş yap", 401); }
  if (!r.ok) throw new PanelHatasi(j.message ?? "Mağaza sunucusu yanıt vermedi", r.status);
}
export type KampanyaDurumu = "planlandi" | "yayinda" | "bitti";
export type KampanyaOzeti = {
  id: string; ad: string; adres: string; aciklama: string | null; baslangic: string; bitis: string; durum: KampanyaDurumu;
  indirim_turu: "yuzde" | "tl"; indirim_degeri: number; en_yuksek_oran: number; urun_sayisi: number;
  serit: boolean; geri_sayim: boolean; rozet: boolean;
};
export type KampanyaDetayi = KampanyaOzeti & {
  urunler: { product_id: string; ad: string; handle: string; normal: number | null; elle_fiyat: number | null;
    kampanya_fiyati: number; oran: number; numaralar: string[] | null; en_dusuk_30: number; otuz_gun_uyarisi: boolean; diger_kampanyalar: string[] }[];
};
export type KampanyaFormUrunu = { product_id: string; ad: string; handle: string; gorsel?: string | null; yayinda: boolean; normal: number | null; en_dusuk_30: number | null; numaralar: string[] };
export const KAMPANYA_DURUMU: Record<KampanyaDurumu, string> = { yayinda: "Yayında", planlandi: "Planlandı", bitti: "Bitti" };

// Giden e-postalar (üyelik ve sipariş e-postaları). html yalnız yerel denemede gelir.
export type EpostaListesi = {
  yerel: boolean;
  epostalar: { id: string; kime: string; sablon: string; tarih: string; durum: string; konu: string; metin?: string; html?: string }[];
};
