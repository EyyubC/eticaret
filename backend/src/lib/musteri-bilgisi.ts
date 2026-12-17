// Ödeme adımındaki müşteri ve teslimat bilgisinin sunucu tarafı doğrulaması (T-CL-008, CG-015).
// Vitrin formu ne gönderirse göndersin sipariş yalnız buradan geçen bilgiyle açılır.
//
// Girdi (POST /store/carts/:id/musteri gövdesi):
//   ad, soyad, telefon, eposta, il, ilce, acik_adres, posta_kodu (isteğe bağlı)
// Sepette karşılığı:
//   email = eposta; shipping_address = billing_address =
//   { first_name: ad, last_name: soyad, phone: telefon (05XXXXXXXXX), address_1: acik_adres,
//     city: ilce, province: il, postal_code, country_code: "tr" }

export type MusteriGirdisi = {
  ad?: unknown; soyad?: unknown; telefon?: unknown; eposta?: unknown
  il?: unknown; ilce?: unknown; acik_adres?: unknown; posta_kodu?: unknown
}

export type Alan = "ad" | "soyad" | "telefon" | "eposta" | "il" | "ilce" | "acik_adres" | "posta_kodu"
// eksik: boş veya gönderilmemiş · gecersiz: biçim yanlış · ornek: deneme/örnek değer, gerçek müşteri bilgisi değil
export type AlanHatasi = "eksik" | "gecersiz" | "ornek"

export type MusteriBilgisi = {
  ad: string; soyad: string; telefon: string; eposta: string
  il: string; ilce: string; acik_adres: string; posta_kodu: string | null
}

export type DogrulamaSonucu =
  | { gecerli: true; bilgi: MusteriBilgisi }
  | { gecerli: false; alanlar: Partial<Record<Alan, AlanHatasi>> }

export const ILLER = [
  "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Aksaray", "Amasya", "Ankara", "Antalya", "Ardahan", "Artvin",
  "Aydın", "Balıkesir", "Bartın", "Batman", "Bayburt", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa",
  "Çanakkale", "Çankırı", "Çorum", "Denizli", "Diyarbakır", "Düzce", "Edirne", "Elazığ", "Erzincan", "Erzurum",
  "Eskişehir", "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Iğdır", "Isparta", "İstanbul", "İzmir",
  "Kahramanmaraş", "Karabük", "Karaman", "Kars", "Kastamonu", "Kayseri", "Kilis", "Kırıkkale", "Kırklareli",
  "Kırşehir", "Kocaeli", "Konya", "Kütahya", "Malatya", "Manisa", "Mardin", "Mersin", "Muğla", "Muş", "Nevşehir",
  "Niğde", "Ordu", "Osmaniye", "Rize", "Sakarya", "Samsun", "Şanlıurfa", "Siirt", "Sinop", "Şırnak", "Sivas",
  "Tekirdağ", "Tokat", "Trabzon", "Tunceli", "Uşak", "Van", "Yalova", "Yozgat", "Zonguldak",
]

// Eski vitrinin sabit kullandığı değerler; artık sipariş açmaz.
const ORNEK_EPOSTALAR = ["misafir@ornek.test"]
const ORNEK_ADRESLER = ["örnek mah. 1"]

const kucuk = (s: string) => s.toLocaleLowerCase("tr-TR")
const temiz = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "").replace(/\s+/g, " ").trim()

// İl adını büyük/küçük harf ve "Istanbul" gibi noktasız yazımdan bağımsız eşler.
const sade = (s: string) => kucuk(s).replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "")
const ilBul = (s: string) => ILLER.find((il) => sade(il) === sade(s)) ?? null

const ISIM = /^[\p{L}][\p{L}\p{M} .'-]*$/u
const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Türkiye numarası: +90, 90, 0 önekli veya öneksiz 10 hane; 2-4 sabit hat, 5 cep, 8 (850). Sonuç 0XXXXXXXXXX.
export function telefonNormallestir(girdi: string): string | null {
  let r = girdi.replace(/[\s().-]/g, "")
  if (r.startsWith("+")) r = r.slice(1)
  if (/\D/.test(r)) return null
  if (r.length === 12 && r.startsWith("90")) r = r.slice(2)
  else if (r.length === 11 && r.startsWith("0")) r = r.slice(1)
  if (r.length !== 10 || !/^[2-58]/.test(r)) return null
  if (/^(\d)\1+$/.test(r.slice(3))) return null // 5000000000 gibi yer tutucular
  return "0" + r
}

export function musteriDogrula(g: MusteriGirdisi): DogrulamaSonucu {
  const alanlar: Partial<Record<Alan, AlanHatasi>> = {}
  const ham = {
    ad: temiz(g.ad), soyad: temiz(g.soyad), telefon: temiz(g.telefon), eposta: temiz(g.eposta).toLowerCase(),
    il: temiz(g.il), ilce: temiz(g.ilce), acik_adres: temiz(g.acik_adres), posta_kodu: temiz(g.posta_kodu),
  }
  const zorunlu: Alan[] = ["ad", "soyad", "telefon", "eposta", "il", "ilce", "acik_adres"]
  for (const a of zorunlu) if (!ham[a]) alanlar[a] = "eksik"

  for (const a of ["ad", "soyad"] as const)
    if (ham[a] && (ham[a].length < 2 || ham[a].length > 50 || !ISIM.test(ham[a]))) alanlar[a] = "gecersiz"

  const telefon = ham.telefon ? telefonNormallestir(ham.telefon) : null
  if (ham.telefon && !telefon) alanlar.telefon = "gecersiz"

  if (ham.eposta) {
    if (ham.eposta.length > 254 || !EPOSTA.test(ham.eposta)) alanlar.eposta = "gecersiz"
    else if (ORNEK_EPOSTALAR.includes(ham.eposta)) alanlar.eposta = "ornek"
  }

  const il = ham.il ? ilBul(ham.il) : null
  if (ham.il && !il) alanlar.il = "gecersiz"
  if (ham.ilce && (ham.ilce.length < 2 || ham.ilce.length > 50 || !ISIM.test(ham.ilce))) alanlar.ilce = "gecersiz"

  if (ham.acik_adres) {
    if (ham.acik_adres.length < 10 || ham.acik_adres.length > 250) alanlar.acik_adres = "gecersiz"
    else if (ORNEK_ADRESLER.includes(kucuk(ham.acik_adres))) alanlar.acik_adres = "ornek"
  }
  if (ham.posta_kodu && !/^\d{5}$/.test(ham.posta_kodu)) alanlar.posta_kodu = "gecersiz"

  if (Object.keys(alanlar).length) return { gecerli: false, alanlar }
  return {
    gecerli: true,
    bilgi: {
      ad: ham.ad, soyad: ham.soyad, telefon: telefon!, eposta: ham.eposta,
      il: il!, ilce: ham.ilce, acik_adres: ham.acik_adres, posta_kodu: ham.posta_kodu || null,
    },
  }
}

export function sepetAdresi(b: MusteriBilgisi) {
  return {
    first_name: b.ad, last_name: b.soyad, phone: b.telefon, address_1: b.acik_adres,
    city: b.ilce, province: b.il, postal_code: b.posta_kodu ?? undefined, country_code: "tr",
  }
}

// Sepette kayıtlı e-posta ve teslimat adresini aynı kurallarla yeniden denetler.
// Ödeme başlatılırken ve sipariş açılırken kullanılır; standart Medusa uçlarıyla yazılmış bilgi de buradan geçmek zorunda.
export function sepetMusteriDogrula(cart: { email?: string | null; shipping_address?: any }): DogrulamaSonucu {
  const a = cart.shipping_address ?? {}
  return musteriDogrula({
    ad: a.first_name, soyad: a.last_name, telefon: a.phone, eposta: cart.email,
    il: a.province, ilce: a.city, acik_adres: [a.address_1, a.address_2].filter(Boolean).join(" "), posta_kodu: a.postal_code,
  })
}

export const MUSTERI_HATA_MESAJI = "Müşteri bilgilerinde eksik veya hatalı alan var"

// Hesaptaki kayıtlı adres (Medusa /store/customers/me/addresses gövdesi) ödeme formuyla aynı kurallardan geçer;
// böylece kayıtlı adres seçilince /musteri ucu reddetmez. Alanlar Medusa adlarıyla döner (ör. telefon → phone).
export const ADRES_ALANLARI = ["first_name", "last_name", "phone", "address_1", "address_2", "city", "province", "postal_code", "country_code"] as const
const ADRES_ALAN_ADI: Partial<Record<Alan, string>> = {
  ad: "first_name", soyad: "last_name", telefon: "phone", il: "province", ilce: "city", acik_adres: "address_1", posta_kodu: "postal_code",
}
export function kayitliAdresDogrula(a: Record<string, any>):
  | { gecerli: true; adres: ReturnType<typeof sepetAdresi> & { address_2: null } }
  | { gecerli: false; alanlar: Record<string, AlanHatasi> } {
  const sonuc = musteriDogrula({
    ad: a.first_name, soyad: a.last_name, telefon: a.phone, eposta: "adres@ornek.tr",
    il: a.province, ilce: a.city, acik_adres: [a.address_1, a.address_2].filter(Boolean).join(" "), posta_kodu: a.postal_code,
  })
  const ulke = String(a.country_code ?? "tr").toLowerCase()
  if (!sonuc.gecerli || ulke !== "tr") {
    const alanlar: Record<string, AlanHatasi> = {}
    if (!sonuc.gecerli) for (const [k, v] of Object.entries(sonuc.alanlar)) alanlar[ADRES_ALAN_ADI[k as Alan] ?? k] = v!
    if (ulke !== "tr") alanlar.country_code = "gecersiz"
    return { gecerli: false, alanlar }
  }
  return { gecerli: true, adres: { ...sepetAdresi(sonuc.bilgi), address_2: null } }
}
