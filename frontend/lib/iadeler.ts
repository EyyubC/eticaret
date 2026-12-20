import { accountRequest, BackendHatasi, istek } from "./backend.ts";

export type ReturnKind = "iade" | "degisim";
type Payer = "magaza" | "musteri";
type Item = { ad: string; numara: string | null; adet: number };
export type ReturnItem = Item & {
  item_id: string;
  talep_edilebilir_adet: number;
  numaralar: { numara: string; stokta: boolean }[];
};
export type ReturnOrder = {
  no: number;
  son_gun: string | null;
  talep_acilabilir: boolean;
  degisim_acilabilir: boolean;
  neden: "teslim_edilmedi" | "sure_doldu" | "iptal" | null;
  kalemler: ReturnItem[];
};
export type ReturnRequest = {
  id: string;
  no: string;
  siparis_no: number;
  tur: ReturnKind;
  durum: "bekliyor" | "onaylandi" | "ulasti" | "tamamlandi" | "reddedildi";
  kalemler: (Item & { yeni_numara: string | null })[];
  gonderim: { kargo: string; adres: string | null; not: string | null; kod: string; kargo_ucreti: Payer } | null;
  red: { sebep: string | null } | null;
  magaza_fotograflari: string[];
  iade_tutari: number | null;
  kismi_sebep: string | null;
  kargo: { firma: string; takip_no: string; link: string } | null;
};
export type ReturnLookup = {
  siparis: ReturnOrder;
  talepler: ReturnRequest[];
  kurallar: { sure_gun: number; sebepler: { kod: string; ad: string }[]; kargo_ucreti: Record<ReturnKind, Payer> };
};
export type AccountReturns = { siparisler: ReturnOrder[]; talepler: ReturnRequest[] };
export type ReturnAccess = { no: number; eposta?: string };
export type ReturnLine = { item_id: string; adet: number; yeni_numara?: string };

export function findReturnOrder(access: ReturnAccess) {
  return access.eposta
    ? istek<ReturnLookup>("/store/iadeler/siparis", access)
    : accountRequest<ReturnLookup>("iadeSiparis", access);
}

export async function createReturn(access: ReturnAccess, details: {
  tur: ReturnKind; sebep: string; aciklama: string; kalemler: ReturnLine[]; fotograflar: { veri: string }[];
}) {
  const body = { ...access, ...details };
  const result = access.eposta
    ? await istek<{ talep: ReturnRequest }>("/store/iadeler", body)
    : await accountRequest<{ talep: ReturnRequest }>("iadeAc", body);
  return result.talep;
}

export function returnError(error: unknown, lines: ReturnLine[] = [], items: ReturnItem[] = []) {
  if (!(error instanceof BackendHatasi)) return "Bağlantını kontrol edip tekrar dene.";
  if (error.durum === 401 || error.durum === 404 || !error.alanlar) {
    return error.durum === 404 ? "Sipariş bulunamadı. Sipariş bilgilerini kontrol et." : error.message;
  }
  const fields = error.alanlar;
  if (fields.no === "sure_doldu") return "Bu siparişin iade ve değişim süresi doldu.";
  if (fields.no === "teslim_edilmedi") return "Sipariş teslim edildikten sonra talep açabilirsin.";
  for (const [field, reason] of Object.entries(fields)) {
    const match = /^kalemler\.(\d+)(?:\.(adet|yeni_numara))?$/.exec(field);
    if (!match) continue;
    const item = items.find(item => item.item_id === lines[Number(match[1])]?.item_id);
    const name = item?.ad ?? "Seçtiğin ürün";
    if (match[2] === "yeni_numara") return reason === "stok_yok"
      ? `${name} için seçtiğin numarada yeterli stok kalmadı. Başka bir numara seç veya iade talebi aç.`
      : `${name} için geçerli bir yeni numara seç.`;
    return `${name} için talep edilebilir adet değişti. Sipariş bilgilerini yenileyip tekrar dene.`;
  }
  if (fields.fotograflar) return "En fazla üç JPG, PNG veya WebP fotoğrafı ekleyebilirsin.";
  if (fields.aciklama) return "Açıklama 1.000 karakteri geçmemeli. Diğer sebebini seçtiysen en az 5 karakter yaz.";
  return "Talep bilgilerini kontrol edip tekrar dene.";
}

export async function returnPhoto(file: File) {
  const photo = await createImageBitmap(file).catch(() => {
    throw new Error("Fotoğraf açılamadı. JPG, PNG veya WebP dosyası seç.");
  });
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1200 / Math.max(photo.width, photo.height));
    canvas.width = Math.max(1, Math.round(photo.width * scale));
    canvas.height = Math.max(1, Math.round(photo.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Fotoğraf hazırlanamadı.");
    context.drawImage(photo, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL("image/webp", 0.8);
    const data = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.8);
    if (data.length > 2_000_000) throw new Error("Fotoğraf çok büyük. Daha küçük bir fotoğraf seç.");
    return { veri: data };
  } finally {
    photo.close();
  }
}
