// Yasal sayfalar (T-CL-022): metinler backend'den (/store/yasal) sunucu tarafında okunur.
// Şirket bilgileri panelden girilir; boş alanlar metinde [Şirket unvanı] gibi görünür.
import { GET as ayarlar } from "../app/api/ayar/route";

export type Satici = Record<string, string | null> & { magaza_adi: string };
export type BelgeOzeti = { kod: string; baslik: string; ozet: string; yol: string };
export type Belge = {
  kod: string; baslik: string; ozet: string; surum: string; taslak: boolean; avukat_notu: string;
  eksik_bilgiler: string[]; bolumler: { baslik: string; metin: string[] }[];
};

async function oku<T>(yol: string): Promise<T | null> {
  try {
    const a = await (await ayarlar()).json();
    if (!a.publishable_key) return null;
    const r = await fetch(a.backend + yol, {
      cache: "no-store", signal: AbortSignal.timeout(10000),
      headers: { "x-publishable-api-key": a.publishable_key },
    });
    return r.ok ? (await r.json()) as T : null;
  } catch { return null; }
}

export const yasalListe = () => oku<{ surum: string; satici: Satici; belgeler: BelgeOzeti[] }>("/store/yasal");

export function yasalBelge(kod: string, sepet?: string) {
  if (!/^[a-z-]{2,40}$/.test(kod)) return Promise.resolve(null);
  const q = sepet && /^cart_[A-Za-z0-9]+$/.test(sepet) ? "?cart_id=" + sepet : "";
  return oku<Belge>(`/store/yasal/${kod}${q}`);
}
