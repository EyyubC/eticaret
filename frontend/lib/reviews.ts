import { accountRequest, BackendHatasi, istek } from "./backend.ts";

export type ReviewSummary = { ortalama: number | null; adet: number };
export type ReviewSort = "yeni" | "yuksek" | "dusuk" | "yorumlu";

export type Fit = "dar" | "tam" | "genis";
type Review = {
  id: string;
  ad: string;
  puan: number;
  metin: string | null;
  numara: string | null;
  kalip: Fit | null;
  tarih: string;
  satici_yaniti: string | null;
};

export type ReviewPage = {
  ozet: ReviewSummary & {
    dagilim: Record<number, number>;
    kalip: Record<Fit, number>;
  };
  yorumlar: Review[];
  toplam: number;
};

export async function reviewSummaries() {
  const response = await istek<{ ozetler: Record<string, ReviewSummary> }>("/store/yorumlar/ozet");
  return response.ozetler;
}

export const reviewsPerPage = 10;

export function productReviews(handle: string, sort: ReviewSort, offset: number) {
  const query = new URLSearchParams({
    handle, siralama: sort, limit: String(reviewsPerPage), offset: String(offset),
  });
  return istek<ReviewPage>("/store/yorumlar?" + query.toString());
}

export type ReviewTarget = { handle: string; urun_adi: string; numara: string | null };
export type MemberReview = ReviewTarget & Pick<Review, "ad" | "puan" | "metin" | "kalip" | "tarih" | "satici_yaniti"> & {
  durum: "bekliyor" | "yayinda" | "gizli";
};
export type MemberReviewList = {
  yorumlanabilir: (ReviewTarget & { siparis_no: number })[];
  yorumlarim: MemberReview[];
};
export type ReviewInput = { handle: string; puan: number; metin: string; kalip: Fit | ""; isim_gizle: boolean };

export const memberReviews = () => accountRequest<MemberReviewList>("yorumlar");
export const saveReview = (input: ReviewInput) => accountRequest<{ yorum: MemberReview }>("yorumKaydet", input);
export const deleteReview = (handle: string) => accountRequest<{ silinen: number }>("yorumSil", {}, undefined, handle);

export function reviewError(error: unknown) {
  if (!(error instanceof BackendHatasi)) return "Bağlantını kontrol edip tekrar dene.";
  const fields = error.alanlar;
  if (fields?.handle === "teslim_yok") return "Bu ürün artık değerlendirmeye uygun değil. Listeyi yenileyip tekrar dene.";
  if (fields?.puan) return "1 ile 5 arasında bir yıldız puanı seç.";
  if (fields?.metin) return "Yorumun 10 ile 1.000 karakter arasında olmalı.";
  return error.message;
}
