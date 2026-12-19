import { istek } from "./backend";

export type ReviewSummary = { ortalama: number | null; adet: number };
export type ReviewSort = "yeni" | "yuksek" | "dusuk" | "yorumlu";

type Fit = "dar" | "tam" | "genis";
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
