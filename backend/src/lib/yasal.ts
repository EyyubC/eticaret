import { MedusaError, Modules } from "@medusajs/framework/utils"
import { MAGAZA_ADI } from "./eposta"
import { ayarlariOku as iadeAyarlariOku } from "./iade"
import { KARGO_TL, KARGOYA_VERILIS_IS_GUNU } from "./katalog-verisi"

// Yasal sayfa metinleri (T-CL-019): ön bilgilendirme formu, mesafeli satış sözleşmesi, KVKK aydınlatma metni,
// iade ve değişim koşulları, çerez politikası.
// TASLAKTIR: yayından önce bir avukata kontrol ettirilmelidir. Şirket bilgileri panelden (Ayarlar → Şirket bilgileri)
// doldurulur; boş alanlar metinde [Şirket unvanı] gibi köşeli parantezle görünür.
// İade süresi ve kargo bilgisi iade ayarlarından ve katalog ayarlarından okunur; ayar değişince metin de değişir.

export const YASAL_SURUM = "taslak-2026-12"
export const AVUKAT_NOTU = "Bu metin taslaktır. Yayına almadan önce bir avukata kontrol ettirin."

export const SIRKET_ALANLARI = [
  { kod: "unvan", ad: "Şirket unvanı", zorunlu: true },
  { kod: "adres", ad: "Açık adres", zorunlu: true },
  { kod: "telefon", ad: "Telefon", zorunlu: true },
  { kod: "eposta", ad: "E-posta adresi", zorunlu: true },
  { kod: "mersis_no", ad: "MERSİS numarası", zorunlu: false },
  { kod: "vergi", ad: "Vergi dairesi ve numarası", zorunlu: true },
  { kod: "kep", ad: "KEP adresi", zorunlu: false },
] as const
export type SirketAlani = (typeof SIRKET_ALANLARI)[number]["kod"]
export type SirketBilgileri = Record<SirketAlani, string | null>

async function magaza(container: any) {
  const [s] = await container.resolve(Modules.STORE).listStores({}, { select: ["id", "metadata"] })
  return s
}

export async function sirketOku(container: any): Promise<SirketBilgileri> {
  const kayit = (await magaza(container))?.metadata?.sirket_bilgileri ?? {}
  return Object.fromEntries(SIRKET_ALANLARI.map((a) => [a.kod, kayit[a.kod] ?? null])) as SirketBilgileri
}

export async function sirketYaz(container: any, g: Record<string, unknown>) {
  const yeni = { ...(await sirketOku(container)) }
  for (const a of SIRKET_ALANLARI) {
    if (g[a.kod] === undefined) continue
    const s = g[a.kod] === null ? "" : String(g[a.kod]).replace(/\s+/g, " ").trim()
    if (s.length > 300) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${a.ad} en çok 300 karakter olabilir`)
    yeni[a.kod] = s || null
  }
  const s = await magaza(container)
  await container.resolve(Modules.STORE).updateStores(s.id, { metadata: { ...(s.metadata ?? {}), sirket_bilgileri: yeni } })
  return yeni
}

export const eksikAlanlar = (b: SirketBilgileri) => SIRKET_ALANLARI.filter((a) => a.zorunlu && !b[a.kod]).map((a) => a.ad)

// ---- Metinler ----
// {{alan}} yer tutucuları doldurulur. Sipariş alanları (alici_*, urun_listesi, toplam…) yalnız sepet verilince dolar.

type Bolum = { baslik: string; metin: string[] }
type Belge = { kod: string; baslik: string; ozet: string; bolumler: Bolum[] }

const SATICI = [
  "Unvan: {{unvan}}",
  "Adres: {{adres}}",
  "Telefon: {{telefon}}",
  "E-posta: {{eposta}}",
  "KEP adresi: {{kep}}",
  "MERSİS no: {{mersis_no}}",
  "Vergi dairesi ve no: {{vergi}}",
  "İnternet sitesi: {{site}}",
]

const ALICI = ["Ad soyad: {{alici_ad}}", "Teslimat adresi: {{alici_adres}}", "Telefon: {{alici_telefon}}", "E-posta: {{alici_eposta}}"]

const SIPARIS = [
  "{{urun_listesi}}",
  "Ürünler toplamı (KDV dahil): {{ara_toplam}}",
  "Kargo ücreti: {{kargo_ucreti}}",
  "Ödenecek toplam tutar (KDV dahil): {{toplam}}",
]

const CAYMA = [
  "Alıcı, ürünü teslim aldığı günden başlayarak {{iade_gun}} gün içinde hiçbir gerekçe göstermeden ve cezai şart ödemeden sözleşmeden cayma hakkına sahiptir. Birden fazla ürün ayrı ayrı teslim edildiyse süre son ürünün teslim alındığı gün başlar.",
  "Cayma bildirimi; sitedeki “Siparişlerim” ya da “Sipariş takip” sayfasından iade talebi açılarak veya {{eposta}} adresine yazılı olarak yapılabilir. Süre içinde gönderilen bildirim yeterlidir.",
  "Alıcı, cayma bildiriminden itibaren 10 gün içinde ürünü satıcıya geri gönderir. Satıcının anlaşmalı kargo şirketi ({{kargo_firmasi}}) ile yapılan iade gönderisinin ücreti satıcıya aittir.",
  "Satıcı, cayma bildiriminin kendisine ulaştığı tarihten itibaren en geç 14 gün içinde, teslimat ücreti dahil tahsil ettiği tüm bedeli alıcının ödeme yaptığı araçla, alıcıya masraf çıkarmadan iade eder.",
  "Ürünün, işleyişine ve kullanım talimatına uygun denenmesi dışında kullanılmasından doğan değer kaybından alıcı sorumludur. Bu durumda satıcı değer kaybını gerekçesiyle birlikte alıcıya bildirir ve iade bedelinden düşebilir.",
  "Alıcının isteğine veya kişisel ihtiyaçlarına göre özel olarak hazırlanan ürünlerde (ör. ölçüye göre üretim) cayma hakkı kullanılamaz. Sitedeki standart numaralı ürünler bu kapsamda değildir.",
]

const SIKAYET = [
  "Şikâyet ve itirazlar için önce satıcıya {{telefon}} ve {{eposta}} üzerinden başvurulabilir.",
  "Uyuşmazlıklarda, Ticaret Bakanlığınca her yıl belirlenen parasal sınırlar içinde alıcının yerleşim yerindeki veya işlemin yapıldığı yerdeki Tüketici Hakem Heyetine, bu sınırların üzerinde Tüketici Mahkemesine başvurulabilir. Başvurular e-Devlet üzerinden TÜBİS ile de yapılabilir.",
]

export const BELGELER: Belge[] = [
  {
    kod: "on-bilgilendirme",
    baslik: "Ön Bilgilendirme Formu",
    ozet: "Sipariş vermeden önce gösterilir; ödeme adımında okunup onaylanır.",
    bolumler: [
      { baslik: "1. Satıcı bilgileri", metin: SATICI },
      { baslik: "2. Alıcı bilgileri", metin: ALICI },
      { baslik: "3. Ürünler ve fiyat", metin: [...SIPARIS, "Fiyatlara KDV dahildir. Kampanyalı fiyatlar kampanya süresince geçerlidir; sepetteki fiyat sipariş anında sabitlenir."] },
      { baslik: "4. Ödeme", metin: ["Ödeme, sitede sunulan kredi/banka kartı ile yapılır. Kart bilgileri satıcıda saklanmaz; ödeme kuruluşunun güvenli sayfasında işlenir."] },
      { baslik: "5. Teslimat", metin: [
        "Ürünler siparişe göre hazırlanır ve sipariş tarihinden itibaren tahmini {{kargoya_verilis}} iş günü içinde {{kargo_firmasi}} ile kargoya verilir. Teslimat yasal üst sınır olan 30 günü aşamaz.",
        "Kargo takip numarası e-posta ile ve “Sipariş takip” sayfasından bildirilir.",
        "Teslimat masrafı: {{kargo_ucreti}}.",
      ] },
      { baslik: "6. Cayma hakkı", metin: CAYMA },
      { baslik: "7. Şikâyet ve uyuşmazlık", metin: SIKAYET },
    ],
  },
  {
    kod: "mesafeli-satis",
    baslik: "Mesafeli Satış Sözleşmesi",
    ozet: "Siparişle birlikte kurulan sözleşme; sipariş e-postasıyla alıcıya gönderilir.",
    bolumler: [
      { baslik: "Madde 1 – Taraflar", metin: ["SATICI", ...SATICI, "ALICI", ...ALICI] },
      { baslik: "Madde 2 – Konu", metin: ["Bu sözleşme, alıcının {{site}} üzerinden elektronik ortamda sipariş verdiği aşağıdaki ürünlerin satışı ve teslimine ilişkin tarafların hak ve yükümlülüklerini, 6502 sayılı Tüketicinin Korunması Hakkında Kanun ve Mesafeli Sözleşmeler Yönetmeliği hükümlerine göre düzenler."] },
      { baslik: "Madde 3 – Ürünler, fiyat ve ödeme", metin: [...SIPARIS, "Sipariş tarihi: {{siparis_tarihi}}", "Ödeme kart ile peşin alınır. Taksitli ödemede bankanın uyguladığı koşullar geçerlidir."] },
      { baslik: "Madde 4 – Teslimat", metin: [
        "Ürün, alıcının bildirdiği teslimat adresine {{kargo_firmasi}} ile gönderilir. Tahmini kargoya veriliş süresi {{kargoya_verilis}} iş günüdür; teslim süresi 30 günü geçemez.",
        "Satıcı, siparişi yerine getiremeyeceğini anlarsa bunu süre dolmadan alıcıya bildirir ve tahsil edilen tutarı bildirimden itibaren en geç 14 gün içinde iade eder.",
        "Teslim anında pakette hasar varsa alıcının kargo görevlisine tutanak tutturması önerilir.",
      ] },
      { baslik: "Madde 5 – Cayma hakkı", metin: CAYMA },
      { baslik: "Madde 6 – Ayıplı ürün", metin: ["Ürün ayıplı (kusurlu) veya siparişten farklı çıkarsa alıcı, 6502 sayılı Kanunun 11. maddesindeki seçimlik haklarından birini (sözleşmeden dönme, bedel indirimi, ücretsiz onarım, ayıpsız misliyle değişim) kullanabilir. Bu durumda tüm kargo masrafları satıcıya aittir."] },
      { baslik: "Madde 7 – Kişisel veriler", metin: ["Alıcının kişisel verileri, sitedeki KVKK Aydınlatma Metnine uygun olarak işlenir."] },
      { baslik: "Madde 8 – Uyuşmazlık", metin: SIKAYET },
      { baslik: "Madde 9 – Yürürlük", metin: ["Alıcı, ön bilgilendirme formunu ve bu sözleşmeyi okuyup elektronik ortamda onaylayarak siparişi verdiğinde sözleşme kurulmuş olur. Sözleşme ve sipariş bilgileri satıcı tarafından en az 3 yıl saklanır."] },
    ],
  },
  {
    kod: "kvkk-aydinlatma",
    baslik: "KVKK Aydınlatma Metni",
    ozet: "Kişisel verilerin hangi amaçla işlendiği; üyelik ve ödeme formunda bağlantısı verilir.",
    bolumler: [
      { baslik: "Veri sorumlusu", metin: ["6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında veri sorumlusu {{unvan}} ({{adres}}) olup {{magaza_adi}} markasıyla {{site}} adresinde satış yapar."] },
      { baslik: "İşlenen veriler", metin: [
        "Kimlik ve iletişim: ad, soyad, telefon, e-posta, teslimat adresi.",
        "Müşteri işlem: sipariş, iade/değişim talepleri, ürün soruları ve değerlendirmeler, üyelik bilgileri.",
        "İşlem güvenliği: IP adresi, oturum ve işlem kayıtları.",
        "Ödeme: kart bilgileri satıcıda tutulmaz; ödeme kuruluşu tarafından işlenir. Satıcıda yalnız ödeme sonucu ve tutar bulunur.",
      ] },
      { baslik: "Amaçlar ve hukuki sebepler", metin: [
        "Siparişin alınması, ödemenin tahsili, kargolanması, iade ve değişim işlemleri: sözleşmenin kurulması ve ifası (KVKK md. 5/2-c).",
        "Fatura, muhasebe ve yasal saklama yükümlülükleri, yetkili kurumların talepleri: hukuki yükümlülük (md. 5/2-ç).",
        "Üyelik hesabı, sipariş takibi, müşteri sorularının yanıtlanması ve site güvenliği: sözleşmenin ifası ve meşru menfaat (md. 5/2-c, 5/2-f).",
        "Kampanya ve tanıtım iletileri yalnız ayrıca verilen açık rıza ve ticari ileti onayı ile gönderilir; onay her zaman geri alınabilir.",
      ] },
      { baslik: "Aktarım", metin: [
        "Veriler yalnız yukarıdaki amaçlar için gerekli olduğu kadar şu alıcılara aktarılır: kargo şirketi ({{kargo_firmasi}}), ödeme kuruluşu, e-fatura ve muhasebe hizmeti sağlayıcıları, e-posta gönderim ve barındırma (sunucu) hizmeti sağlayıcıları, kanunen yetkili kamu kurum ve kuruluşları.",
        "Hizmet sağlayıcılardan biri yurt dışında bulunursa aktarım KVKK md. 9'daki şartlara uygun yapılır: [yurt dışı aktarım bilgisi yayından önce eklenecek].",
      ] },
      { baslik: "Toplama yöntemi", metin: ["Veriler internet sitesindeki formlar, üyelik ve sipariş adımları, iletişim kanalları ve çerezler aracılığıyla elektronik ortamda toplanır."] },
      { baslik: "Saklama süreleri", metin: [
        "Sipariş ve fatura kayıtları ilgili vergi ve ticaret mevzuatının öngördüğü süre (10 yıl) boyunca, mesafeli sözleşme kayıtları en az 3 yıl saklanır.",
        "Üyelik bilgileri hesap kapatılana kadar, sonrasında yasal süreler boyunca saklanır; süre dolunca silinir, yok edilir veya anonim hale getirilir.",
      ] },
      { baslik: "Haklarınız", metin: [
        "KVKK md. 11 uyarınca; verilerinizin işlenip işlenmediğini öğrenme, bilgi talep etme, işleme amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik/yanlış işlenmişse düzeltilmesini, şartları oluşmuşsa silinmesini veya yok edilmesini ve bunların aktarılan kişilere bildirilmesini isteme, otomatik sistemlerle analiz sonucu aleyhinize çıkan sonuca itiraz etme ve kanuna aykırı işleme nedeniyle zararın giderilmesini talep etme haklarına sahipsiniz.",
        "Başvurularınızı {{adres}} adresine yazılı olarak, {{kep}} KEP adresine veya sistemimizde kayıtlı e-posta adresinizden {{eposta}} adresine iletebilirsiniz. Başvurular en geç 30 gün içinde ücretsiz sonuçlandırılır.",
      ] },
    ],
  },
  {
    kod: "iade-degisim",
    baslik: "İade ve Değişim Koşulları",
    ozet: "Müşteriye sade dille iade ve numara değişimi kuralları.",
    bolumler: [
      { baslik: "Süre", metin: ["Ürünü teslim aldığınız günden itibaren {{iade_gun}} gün içinde iade veya numara değişimi talebi açabilirsiniz."] },
      { baslik: "Nasıl yapılır?", metin: [
        "Üyeyseniz “Hesabım → Siparişlerim”, değilseniz “Sipariş takip” sayfasından siparişinizi bulup “İade / değişim talebi” düğmesine basın. Ürünü, sebebi ve varsa açıklamanızı seçin.",
        "Talebiniz onaylanınca size gönderim bilgisi e-posta ile gelir. Ürünü kutusu ve aksesuarlarıyla birlikte {{kargo_firmasi}} ile gönderin. {{iade_adresi}}",
        "{{gonderim_notu}}",
      ] },
      { baslik: "Kargo ücreti", metin: [
        "İade gönderisinin kargo ücreti: {{iade_kargo}}. Numara değişiminde kargo ücreti: {{degisim_kargo}}.",
        "Ürün kusurlu ya da siparişinizden farklı geldiyse tüm kargo ücretleri mağazaya aittir.",
      ] },
      { baslik: "Para iadesi", metin: [
        "Ürün mağazaya ulaşıp kontrol edildikten sonra ödemeniz, ödemeyi yaptığınız karta en geç 14 gün içinde iade edilir. Paranın hesabınıza geçme süresi bankanıza bağlıdır.",
        "Ürün denemenin ötesinde kullanılmışsa (taban aşınması, kir, hasar) değer kaybı fotoğrafla birlikte size bildirilir ve kısmi iade yapılabilir. Kullanımı nedeniyle iadesi kabul edilemeyen ürün aynı kargo ile size geri gönderilir.",
        "Ayakkabıları temiz ve halı gibi yumuşak bir zeminde denemenizi öneririz.",
      ] },
      { baslik: "Numara değişimi", metin: ["Değişim istediğiniz numara mevcutsa ürün size ulaştığında yeni numara kargoya verilir. İstediğiniz numara yoksa para iadesi yapılır."] },
    ],
  },
  {
    kod: "cerez-politikasi",
    baslik: "Çerez Politikası",
    ozet: "Sitede kullanılan çerezler ve tarayıcı kayıtları.",
    bolumler: [
      { baslik: "Çerez nedir?", metin: ["Çerezler, siteyi ziyaret ettiğinizde tarayıcınıza kaydedilen küçük dosyalardır. Benzer şekilde tarayıcının yerel depolama alanı da kullanılabilir."] },
      { baslik: "Kullandığımız çerezler", metin: [
        "Zorunlu çerezler: sepetinizin, üyelik oturumunuzun ve favorilerinizin hatırlanması, ödeme adımlarının güvenli çalışması için kullanılır. Bu çerezler olmadan site çalışmaz; KVKK md. 5/2-c ve 5/2-f kapsamında onay gerektirmez.",
        "Şu anda analiz (ziyaret istatistiği) veya reklam/pazarlama çerezi kullanılmamaktadır. İleride kullanılırsa siteye ilk girişte açık rızanız istenecek ve bu metin güncellenecektir.",
      ] },
      { baslik: "Çerezleri yönetme", metin: ["Tarayıcınızın ayarlarından çerezleri silebilir veya engelleyebilirsiniz. Zorunlu çerezleri engellerseniz sepet ve üyelik işlemleri çalışmayabilir."] },
      { baslik: "İletişim", metin: ["Sorularınız için: {{eposta}}"] },
    ],
  },
]

export const YASAL_SAYFA_YOLU = (kod: string) => `/yasal/${kod}`

const tl = (n: number | null | undefined) =>
  n == null ? null : `${Number(n).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`

const ODEYEN = { magaza: "mağazaya aittir (ücretsiz)", musteri: "müşteriye aittir" } as const

// Sepet verilirse ön bilgilendirme ve sözleşmedeki alıcı/ürün alanları doldurulur.
export async function sepetDegerleri(query: any, cartId: string) {
  const { data: [c] } = await query.graph({
    entity: "cart",
    fields: ["id", "email", "created_at", "item_subtotal", "shipping_total", "total",
      "shipping_address.*", "items.title", "items.variant_title", "items.quantity", "items.unit_price", "items.subtotal", "items.total"],
    filters: { id: cartId },
  })
  if (!c) return null
  const a = c.shipping_address ?? {}
  const adres = [a.address_1, a.address_2, a.postal_code, a.city, a.province].filter(Boolean).join(", ")
  return {
    alici_ad: [a.first_name, a.last_name].filter(Boolean).join(" ") || null,
    alici_adres: adres || null,
    alici_telefon: a.phone ?? null,
    alici_eposta: c.email ?? null,
    urun_listesi: (c.items ?? []).map((i: any) => `• ${i.title}${i.variant_title ? ` (${i.variant_title})` : ""} × ${i.quantity}: ${tl(Number(i.unit_price) * Number(i.quantity))}`).join("\n") || null,
    ara_toplam: tl(c.item_subtotal),
    kargo_ucreti: tl(c.shipping_total),
    toplam: tl(c.total),
    siparis_tarihi: new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }),
  }
}

export async function belgeOlustur(container: any, kod: string, siparis?: Record<string, string | null> | null) {
  const belge = BELGELER.find((b) => b.kod === kod)
  if (!belge) return null
  const sirket = await sirketOku(container)
  const iade = await iadeAyarlariOku(container)
  const site = (process.env.VITRIN_URL || "http://127.0.0.1:3000").replace(/\/+$/, "")
  const etiket = Object.fromEntries(SIRKET_ALANLARI.map((a) => [a.kod, a.ad]))
  const degerler: Record<string, string | null> = {
    ...sirket,
    magaza_adi: MAGAZA_ADI, site,
    kargo_firmasi: "DHL",
    kargoya_verilis: String(KARGOYA_VERILIS_IS_GUNU),
    iade_gun: String(iade.sure_gun),
    iade_kargo: ODEYEN[iade.iade_kargo],
    degisim_kargo: ODEYEN[iade.degisim_kargo],
    iade_adresi: iade.adres ? `Gönderim adresi: ${iade.adres}` : "",
    gonderim_notu: iade.gonderim_notu ?? "",
    kargo_ucreti: siparis?.kargo_ucreti ?? `${KARGO_TL} TL (kampanya ve ücretsiz kargo sınırı sepette gösterilir)`,
    ...(siparis ?? {}),
  }
  const eksik = new Set<string>()
  const doldur = (s: string) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    const v = degerler[k]
    if (v != null && v !== "") return v
    if (v === "") return ""
    if (k in etiket) { eksik.add(etiket[k]); return `[${etiket[k]}]` }
    return "[Sipariş sırasında doldurulur]"
  })
  const bolumler = belge.bolumler.map((b) => ({
    baslik: b.baslik,
    metin: b.metin.map(doldur).filter((m) => m.trim() !== ""),
  }))
  return {
    kod: belge.kod, baslik: belge.baslik, ozet: belge.ozet, surum: YASAL_SURUM, taslak: true, avukat_notu: AVUKAT_NOTU,
    eksik_bilgiler: [...eksik], bolumler,
  }
}
