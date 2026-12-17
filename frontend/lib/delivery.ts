import { districtsFor } from "./districts.ts";

export const ILLER = [
  "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin",
  "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa",
  "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum",
  "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", "İzmir",
  "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kilis", "Kırıkkale", "Kırklareli",
  "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla", "Muş", "Nevşehir",
  "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Şanlıurfa", "Siirt", "Sinop", "Şırnak", "Sivas",
  "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak",
];

export const fields = [
  ["ad", "Ad", "given-name", 50],
  ["soyad", "Soyad", "family-name", 50],
  ["eposta", "E-posta", "email", 254],
  ["telefon", "Telefon", "tel", 24],
  ["il", "İl", "address-level1", 50],
  ["ilce", "İlçe", "address-level2", 50],
  ["acik_adres", "Açık adres", "street-address", 250],
  ["posta_kodu", "Posta kodu (isteğe bağlı)", "postal-code", 5],
] as const;

export type Field = typeof fields[number][0];
export type Delivery = Record<Field, string>;

export function validateDelivery(input: Delivery) {
  const values = { ...input };
  const errors: Partial<Delivery> = {};
  for (const [key, label, , max] of fields) {
    values[key] = input[key].trim().replace(/\s+/g, " ");
    if (key === "posta_kodu" && !values[key]) continue;
    if (!values[key]) errors[key] = label + " alanını doldur.";
    else if (values[key].length > max) errors[key] = "En fazla " + max + " karakter gir.";
    else if (["ad", "soyad", "il", "ilce"].includes(key)
      && !/^\p{L}[\p{L}\p{M} .'-]+$/u.test(values[key])) errors[key] = "En az iki harf gir.";
  }
  if (!ILLER.includes(values.il)) errors.il = "İl seç.";
  else if (!districtsFor(values.il).includes(values.ilce)) errors.ilce = "Seçtiğin ile ait bir ilçe seç.";
  const telefon = values.telefon.replace(/[\s().-]/g, "");
  if (!/^(?:\+?90|0)?[2-58]\d{9}$/.test(telefon) || /^(\d)\1+$/.test(telefon.slice(-7))) errors.telefon = "Alan koduyla birlikte 10 haneli telefon numaranı gir.";
  else values.telefon = "0" + telefon.slice(-10);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.eposta)) errors.eposta = "Geçerli bir e-posta adresi gir.";
  if (values.posta_kodu && !/^\d{5}$/.test(values.posta_kodu)) errors.posta_kodu = "5 haneli posta kodunu gir.";
  if (values.acik_adres.length < 10) errors.acik_adres = "Mahalle, sokak ve bina numarasını yaz.";
  values.eposta = values.eposta.toLowerCase();
  return { values, errors };
}

export class DeliveryError extends Error {
  errors: Partial<Delivery> = {};
  constructor(codes: Record<string, string>) {
    super("İşaretli alanları kontrol et.");
    for (const [key, label] of fields) {
      if (codes[key]) this.errors[key] = codes[key] === "ornek"
        ? "Bu örnek değer kullanılamaz. Farklı bir değer gir."
        : label + " bilgisini kontrol et.";
    }
  }
}
