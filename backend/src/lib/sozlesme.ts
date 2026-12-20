import { belgeOlustur, sepetDegerleri, YASAL_SURUM } from "./yasal"

// Ön bilgilendirme formu ve mesafeli satış sözleşmesi onayının sunucu kaydı (T-CL-026).
// Onay sepetin metadata.sozlesme_onayi alanına yazılır; Medusa sipariş oluşurken sepet metadata'sını siparişe
// kopyalar, böylece her siparişte hangi metin sürümünün, ne zaman, hangi tutar için onaylandığı kalır.
// Ödeme oturumu bu kayıt olmadan açılmaz (middlewares.ts).

export const ONAY_BELGELERI = ["on-bilgilendirme", "mesafeli-satis"] as const

export type SozlesmeKopyasi = { baslik: string; bolumler: { baslik: string; metin: string[] }[] }
export type SozlesmeOnayi = {
  surum: string; belgeler: string[]; zaman: string; ip: string | null; tutar: number; kopyalar?: SozlesmeKopyasi[]
}

export async function sozlesmeKopyalari(container: any, query: any, sepetId: string): Promise<SozlesmeKopyasi[]> {
  const sepet = await sepetDegerleri(query, sepetId)
  if (!sepet) return []
  const belgeler = await Promise.all(ONAY_BELGELERI.map((kod) => belgeOlustur(container, kod, sepet, false)))
  return belgeler.flatMap((b) => b ? [{ baslik: b.baslik, bolumler: b.bolumler }] : [])
}

export function onayKaydi(tutar: number, ip: string | null, simdi = new Date()): SozlesmeOnayi {
  return { surum: YASAL_SURUM, belgeler: [...ONAY_BELGELERI], zaman: simdi.toISOString(), ip, tutar: Number(tutar) }
}

// Onay geçerli mi: güncel metin sürümü, iki belge birden ve onaydan sonra sepet tutarı değişmemiş.
// (Tutar sözleşmenin parçası: sepet değiştiyse müşteri yeni tutarı yeniden onaylamalı.)
export function onayGecerli(metadata: any, sepetTutari: number): boolean {
  const o = metadata?.sozlesme_onayi as SozlesmeOnayi | undefined
  if (!o || o.surum !== YASAL_SURUM) return false
  if (!ONAY_BELGELERI.every((b) => o.belgeler?.includes(b))) return false
  return Math.abs(Number(o.tutar) - Number(sepetTutari)) < 0.01
}

export const ONAY_HATA_MESAJI = "Ödemeye geçmek için Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi'ni onaylaman gerekiyor."
