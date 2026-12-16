import { istek } from "./backend";

// Vitrinde müşteri soruları ve sipariş takibi.
export type CevapliSoru = { id: string; ad: string | null; soru: string; cevap: string; tarih: string };
export const sorulariGetir = async (handle: string) =>
  (await istek<{ sorular: CevapliSoru[] }>("/store/sorular?handle=" + encodeURIComponent(handle))).sorular;
export const soruSor = (handle: string, soru: string, ad: string) => istek("/store/sorular", { handle, soru, ad });
// Önce otomatik yanıtlayıcıya sorulur; cevap yoksa soru sunucuda mağazanın paneline düşer.
export type Oneri = {
  handle: string; ad: string; renk: string | null; fiyat: number | null; topuk_cm: number | null;
  canta_dahil: boolean; gerekce: string; link: string;
};
export type SssYaniti =
  | { bulundu: true; tur?: "oneri" | "soru" | "oneri_yok"; cevaplar: { konu: string; cevap: string }[]; oneriler?: Oneri[]; numara?: string | null }
  | { bulundu: false; iletildi: boolean };
export const sssSor = (handle: string, soru: string, ad: string) => istek<SssYaniti>("/store/sss", { handle, soru, ad });

export type Takip = {
  no: number; asama: "yeni" | "hazirlaniyor" | "kargoda" | "teslim" | "iptal"; tarih: string; toplam: number;
  urunler: { ad: string; secenek: string; adet: number }[];
  tahmini_kargo_tarihi: string;
  kargo: { firma: string; takip_no: string; link: string; tarih: string | null } | null;
};
export const siparisTakip = (no: string, eposta: string) => istek<Takip>("/store/siparis-takip", { no, eposta });
