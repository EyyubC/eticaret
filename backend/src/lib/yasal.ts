import { MedusaError, Modules } from "@medusajs/framework/utils"
import { MAGAZA_ADI } from "./eposta"
import { ayarlariOku as iadeAyarlariOku } from "./iade"
import { KARGO_TL, KARGOYA_VERILIS_IS_GUNU } from "./katalog-verisi"

// Yasal sayfa metinleri (T-CL-019): ön bilgilendirme formu, mesafeli satış sözleşmesi, KVKK aydınlatma metni,
// iade ve değişim koşulları, çerez politikası.
// TASLAKTIR: yayından önce bir avukata kontrol ettirilmelidir. Şirket bilgileri panelden (Ayarlar → Şirket bilgileri)
// doldurulur; boş alanlar metinde [Şirket unvanı] gibi köşeli parantezle görünür.
// İade süresi ve kargo bilgisi iade ayarlarından ve katalog ayarlarından okunur; ayar değişince metin de değişir.

export const YASAL_SURUM = "taslak-2026-12-20"
export const AVUKAT_NOTU = "Bu metin taslaktır. Yayına almadan önce bir avukata kontrol ettirin."

export const SIRKET_ALANLARI = [
  { kod: "unvan", ad: "Şirket unvanı", zorunlu: true },
  { kod: "adres", ad: "Açık adres", zorunlu: true },
  { kod: "telefon", ad: "Telefon", zorunlu: true },
  { kod: "eposta", ad: "E-posta adresi", zorunlu: true },
  { kod: "mersis_no", ad: "MERSİS numarası", zorunlu: false },
  { kod: "vergi", ad: "Vergi dairesi ve numarası", zorunlu: true },
  { kod: "kep", ad: "KEP adresi", zorunlu: false },
  { kod: "ticaret_sicil", ad: "Ticaret sicil no / oda kaydı", zorunlu: false },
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
  "Ticaret sicil no / oda kaydı: {{ticaret_sicil}}",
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
  "Alıcı sözleşmenin kurulmasından itibaren ve ürünü teslim aldıktan sonra {{iade_gun}} gün içinde gerekçe göstermeden ve cezai şart ödemeden cayabilir. Tek siparişteki ürünler ayrı ayrı teslim edilirse süre son ürün teslim edildiğinde başlar.",
  "Cayma kararını “Hesabım → İadelerim” veya misafirler için “Sipariş takibi” ekranından, {{eposta}} adresine e-postayla ya da satıcının tebligat adresine yazılı olarak bildirebilirsiniz. Süre içinde bildirim göndermeniz yeterlidir. Örnek beyan: … numaralı siparişimdeki … ürününe ilişkin sözleşmeden cayma hakkımı kullanıyorum. Ad soyad: …, adres: …, sipariş veya teslim tarihi: …, bildirim tarihi: …. Yazılı başvuruda imzanızı ekleyebilirsiniz.",
  "Satıcı ürünü kendisi almayı teklif etmediyse, alıcı cayma bildirimini gönderdiği tarihten itibaren 14 gün içinde ürünü geri gönderir. {{kargo_firmasi}} ile yapılan iade gönderisini satıcı karşılar. Bulunduğunuz yerde bu taşıyıcının şubesi yoksa satıcı, ürünü ek ücret almadan adresinizden aldırır.",
  "Teslimattan önce cayılırsa geri ödeme süresi, bildirimin satıcıya ulaştığı gün başlar. Teslimattan sonra, ürün {{kargo_firmasi}}'ye teslim edildiğinde veya başka bir taşıyıcı kullanılmışsa ürün satıcıya ulaştığında başlar. Satıcı en geç 14 gün içinde, varsa teslimat masrafları da dahil olmak üzere tahsil ettiği ödemeleri, alıcının kullandığı ödeme aracına uygun şekilde, tek seferde ve masrafsız iade eder.",
  "Alıcı, cayma süresi içinde ürünü işleyişine, teknik özelliklerine ve kullanım talimatlarına uygun denediğinde oluşan değişiklik ve bozulmalardan sorumlu tutulmaz.",
  "Alıcının isteğine veya kişisel ihtiyaçlarına göre özel olarak hazırlanan ürünlerde (ör. ölçüye göre üretim) cayma hakkı kullanılamaz. Sitedeki standart numaralı ürünler bu kapsamda değildir.",
]

const SIKAYET = [
  "Şikâyet ve itirazlar için önce satıcıya {{telefon}} ve {{eposta}} üzerinden başvurulabilir.",
  "Alıcı, yıllık parasal sınır içinde yerleşim yerindeki veya işlemin yapıldığı yerdeki Tüketici Hakem Heyetine başvurabilir. Başvuru e-Devlet üzerinden TÜBİS ile de yapılabilir. Mahkemeye taşınacak uyuşmazlıklarda, 6502 sayılı Kanunun 73/A maddesindeki dava şartı arabuluculuk hükümleri ve istisnaları uygulanır.",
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
        "Siparişin ifası imkânsızlaşırsa satıcı, durumu öğrendiği tarihten itibaren üç gün içinde yazılı olarak veya kalıcı veri saklayıcısıyla alıcıya bildirir. Teslimat masrafları dahil tahsil ettiği ödemeleri bildirim tarihinden itibaren en geç 14 gün içinde iade eder.",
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
        "Teslimat ve geri gönderim için kargo şirketine ({{kargo_firmasi}}), ödeme ve para iadesi için ödeme kuruluşuna, fatura ve muhasebe yükümlülükleri için ilgili hizmet sağlayıcılarına, kanuni talepler için yetkili kamu kurum ve kuruluşlarına, ilgili iş için gerekli veriler aktarılır.",
        "Yurt dışı barındırma: Sitemiz Almanya'daki Hetzner Online GmbH veri merkezinde çalışır. Sipariş ve üyelik verileri, mağaza sitesini çalıştırmak ve kayıtları saklamak için bu sunucuda işlenir.",
        "Yurt dışı e-posta gönderimi: Üyelik doğrulama, şifre yenileme, sipariş, kargo, iade ve değişim e-postalarını iletmek ve gönderimi takip etmek için alıcı e-posta adresi, iletinin içeriği ve gönderim kayıtları Resend tarafından ABD'de işlenir.",
      ] },
      { baslik: "Toplama yöntemi", metin: ["Veriler internet sitesindeki formlar, üyelik ve sipariş adımları, iletişim kanalları ve çerezler aracılığıyla elektronik ortamda toplanır."] },
      { baslik: "Saklama süreleri", metin: [
        "Sipariş ve fatura kayıtları ilgili vergi ve ticaret mevzuatının öngördüğü süre (10 yıl) boyunca, mesafeli sözleşme kayıtları en az 3 yıl saklanır.",
        "Üyelik bilgileri hesap kapatılana kadar, sonrasında yasal süreler boyunca saklanır; süre dolunca silinir, yok edilir veya anonim hale getirilir.",
      ] },
      { baslik: "Haklarınız", metin: [
        "KVKK md. 11 uyarınca; verilerinizin işlenip işlenmediğini öğrenme, bilgi talep etme, işleme amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı üçüncü kişileri bilme, eksik/yanlış işlenmişse düzeltilmesini, şartları oluşmuşsa silinmesini veya yok edilmesini ve bunların aktarılan kişilere bildirilmesini isteme, otomatik sistemlerle analiz sonucu aleyhinize çıkan sonuca itiraz etme ve kanuna aykırı işleme nedeniyle zararın giderilmesini talep etme haklarına sahipsiniz.",
        "Başvurularınızı {{adres}} adresine yazılı olarak, {{kep}} KEP adresine veya sistemimizde kayıtlı e-posta adresinizden {{eposta}} adresine iletebilirsiniz. Güvenli elektronik imza veya mobil imzayla da başvurabilirsiniz. Başvurular, talebin niteliğine göre en kısa sürede ve en geç 30 gün içinde ücretsiz sonuçlandırılır.",
      ] },
    ],
  },
  {
    kod: "iade-degisim",
    baslik: "İade ve Değişim Koşulları",
    ozet: "Müşteriye sade dille iade ve numara değişimi kuralları.",
    bolumler: [
      { baslik: "Cayma ve numara değişimi", metin: ["Sipariş verildikten sonra ve ürünü teslim aldığınız tarihten itibaren {{iade_gun}} gün içinde gerekçe vermeden cayma bildirimi gönderebilirsiniz. Numara değişimini teslimden itibaren {{iade_gun}} gün içinde talep edebilirsiniz."] },
      { baslik: "Nasıl yapılır?", metin: [
        "Cayma bildiriminizi {{eposta}} adresine e-postayla veya satıcının tebligat adresine yazılı olarak iletebilirsiniz. Bildirimin ardından ürünü 14 gün içinde geri gönderin. Gönderim bilgileri veya şubesiz bölgelerde ücretsiz adres alımı için mağazaya ulaşın. {{iade_adresi}}",
        "Numara değişimi için “Hesabım → İadelerim” veya misafirler için “Sipariş takibi” ekranını kullanın. Numara değişimi onaylandığında gönderim bilgisi e-postayla gelir.",
        "{{gonderim_notu}}",
      ] },
      { baslik: "Kargo ücreti", metin: [
        "Cayma kapsamında {{kargo_firmasi}} ile geri gönderim ücretsizdir. Bulunduğunuz yerde bu taşıyıcının şubesi yoksa ürünü mağaza ek ücret almadan adresinizden aldırır. Numara değişiminde kargo ücreti {{degisim_kargo}}.",
        "Ürün kusurlu ya da siparişinizden farklı geldiyse tüm kargo ücretleri mağazaya aittir.",
      ] },
      { baslik: "Para iadesi", metin: [
        "Teslimattan önce caydıysanız para iadesi bildirimin mağazaya ulaştığı tarihten itibaren en geç 14 gün içinde yapılır. Teslimattan sonra süre ürünü {{kargo_firmasi}}'ye verdiğiniz gün, başka bir taşıyıcı seçtiyseniz ürünün mağazaya ulaştığı gün başlar.",
        "İade, alışverişte kullanılan ödeme aracına uygun şekilde, tek seferde ve masrafsız yapılır.",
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
      { baslik: "Çerezler ve yerel kayıtlar", metin: [
        "ww-session — Birinci taraf oturum çerezi. Hesabınıza giriş yaptıktan sonra oturumunuzu sürdürür. Oturum çerezidir ve çıkış yaptığınızda silinir.",
        "walk-women:magaza:v1 — Birinci taraf yerel depolama kaydı. Sepetinizi ve misafir favorilerinizi aynı tarayıcıda hatırlar. Otomatik sona erme süresi yoktur, site verilerini temizleyerek silebilirsiniz.",
        "walk-women:recent:v1 — Birinci taraf yerel depolama kaydı. Son baktığınız ürünleri bu tarayıcıda gösterir. Otomatik sona erme süresi yoktur. Son bakılanlar bölümünden veya tarayıcı ayarlarından silebilirsiniz.",
        "ww-session-change — Birinci taraf yerel depolama kaydı. Giriş ve çıkış değişikliğini açık sekmelere bildirir. Otomatik sona erme süresi yoktur, site verilerini temizleyerek silebilirsiniz.",
        "Şu anda analiz (ziyaret istatistiği) veya reklam/pazarlama çerezi kullanılmamaktadır. İleride kullanılırsa siteye ilk girişte açık rızanız istenecek ve bu metin güncellenecektir.",
      ] },
      { baslik: "Çerezleri yönetme", metin: ["Tarayıcınızın ayarlarından çerezleri silebilir veya engelleyebilirsiniz. Zorunlu çerezleri engellerseniz sepet ve üyelik işlemleri çalışmayabilir."] },
      { baslik: "İletişim", metin: ["Sorularınız için: {{eposta}}"] },
    ],
  },
  {
    kod: "gizlilik-politikasi",
    baslik: "Gizlilik ve Güvenlik Politikası",
    ozet: "Bilgilerinizin nasıl korunduğu, kart güvenliği ve iletişim tercihleri.",
    bolumler: [
      { baslik: "Genel", metin: [
        "{{unvan}} ({{magaza_adi}}) olarak {{site}} adresindeki sitemizi kullanan ziyaretçi ve müşterilerimizin gizliliğine önem veriyoruz. Bu politika, hangi bilgileri neden topladığımızı ve onları nasıl koruduğumuzu sade bir dille anlatır.",
        "Kişisel verilerin işlenmesine ilişkin ayrıntılı bilgi KVKK Aydınlatma Metnindedir; bu politika onun yerine geçmez.",
      ] },
      { baslik: "Topladığımız bilgiler", metin: [
        "Sipariş verirken: ad, soyad, e-posta, telefon ve teslimat adresi.",
        "Üye olursanız ayrıca: şifreniz (yalnız geri çözülemeyen şifrelenmiş hali saklanır), favorileriniz, kayıtlı adresleriniz ve sipariş geçmişiniz.",
        "Ürün sorusu veya değerlendirme yazarsanız: yazdığınız metin ve görünmesini seçtiğiniz ad.",
        "Teknik kayıtlar: IP adresi, tarayıcı bilgisi, işlem zamanı (güvenlik ve yasal yükümlülükler için).",
      ] },
      { baslik: "Kart ve ödeme güvenliği", metin: [
        "Kart bilgileriniz sitemize yazılmaz ve tarafımızca hiçbir şekilde saklanmaz. Ödeme, lisanslı ödeme kuruluşunun 3D Secure destekli güvenli sayfasında işlenir.",
        "Sitemizle aranızdaki tüm bağlantılar SSL/TLS (https) ile şifrelenir. Tarayıcınızın adres çubuğunda kilit simgesini görebilirsiniz.",
      ] },
      { baslik: "Bilgilerinizi nasıl koruyoruz?", metin: [
        "Sunucularımız güvenlik duvarı arkasındadır ve yalnız yetkili kişiler erişebilir. Yönetim paneline şifre ile girilir.",
        "Bilgileriniz satılmaz, kiralanmaz. Yalnız siparişin teslimi, ödeme, fatura ve yasal yükümlülükler için gerekli hizmet sağlayıcılarla (kargo şirketi {{kargo_firmasi}}, ödeme kuruluşu, barındırma ve e-posta sağlayıcısı, muhasebe) gerektiği kadar paylaşılır.",
        "Bir güvenlik ihlali fark edilirse ilgili kişiler ve Kişisel Verileri Koruma Kurulu mevzuatta öngörülen sürede bilgilendirilir.",
      ] },
      { baslik: "E-posta ve ticari iletiler", metin: [
        "Sipariş onayı, kargo bilgisi, iade ve üyelik doğrulama e-postaları işlemin gereği olarak gönderilir.",
        "Kampanya ve tanıtım e-postası veya SMS'i yalnız ayrıca onay verirseniz gönderilir (6563 sayılı Kanun). Onayınızı her iletideki bağlantıdan veya {{eposta}} adresine yazarak geri alabilirsiniz.",
      ] },
      { baslik: "Çerezler", metin: ["Oturum çerezi ve vitrin işlevlerinde kullanılan yerel tarayıcı kayıtlarının ayrıntıları Çerez Politikasındadır."] },
      { baslik: "18 yaş altı", metin: ["Sitemizden alışveriş ve üyelik 18 yaşını doldurmuş kişilere yöneliktir."] },
      { baslik: "Başka sitelere bağlantılar", metin: ["Sitemizden bağlantı verilen başka sitelerin (ör. kargo takip sayfası) gizlilik uygulamalarından o siteler sorumludur."] },
      { baslik: "Değişiklikler ve iletişim", metin: [
        "Bu politika gerektiğinde güncellenir; güncel hali her zaman bu sayfadadır.",
        "Sorularınız için: {{eposta}} · {{telefon}} · {{adres}}",
      ] },
    ],
  },
  {
    kod: "uyelik-sozlesmesi",
    baslik: "Üyelik Sözleşmesi",
    ozet: "Siteye üye olurken kabul edilen kullanım koşulları.",
    bolumler: [
      { baslik: "Madde 1 – Taraflar", metin: [
        "Bu sözleşme, {{site}} sitesinin sahibi {{unvan}} ({{adres}}, {{eposta}}) ile siteye üye olan kişi (Üye) arasında, üyelik formunun onaylanmasıyla elektronik ortamda kurulur.",
      ] },
      { baslik: "Madde 2 – Konu", metin: ["Sözleşmenin konusu, Üyenin siteden yararlanma koşullarını ve tarafların hak ve yükümlülüklerini belirlemektir. Satın alınan ürünler için ayrıca her siparişte Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi geçerlidir."] },
      { baslik: "Madde 3 – Üyelik", metin: [
        "Üyelik ücretsizdir. 18 yaşını doldurmuş, ayırt etme gücüne sahip gerçek kişiler üye olabilir.",
        "Üye, formdaki bilgilerin doğru ve güncel olduğunu kabul eder. Yanlış bilgiden doğan sorumluluk Üyeye aittir.",
        "Üyelik, e-posta adresinin doğrulanmasıyla tamamlanır.",
      ] },
      { baslik: "Madde 4 – Hesap güvenliği", metin: [
        "Şifrenin gizli tutulmasından Üye sorumludur. Hesabın izinsiz kullanıldığını fark eden Üye, şifresini hemen değiştirmeli ve {{eposta}} adresine bildirmelidir.",
        "Hesap kişiseldir, başkasına devredilemez.",
      ] },
      { baslik: "Madde 5 – Kullanım kuralları", metin: [
        "Üye, siteyi yasalara, genel ahlaka ve bu sözleşmeye uygun kullanır.",
        "Ürün soruları ve değerlendirmelerde hakaret, kişisel bilgi (telefon, adres vb.), reklam, yanıltıcı veya başkasının haklarını ihlal eden içerik paylaşılamaz. Mağaza, bu kurallara aykırı içerikleri yayımlamama veya kaldırma hakkına sahiptir.",
        "Sitenin çalışmasını bozacak, güvenliğini tehdit edecek veya otomatik araçlarla veri toplayacak girişimlerde bulunulamaz.",
      ] },
      { baslik: "Madde 6 – Fikri mülkiyet", metin: ["Sitedeki marka, logo, ürün fotoğrafları, metin ve tasarımların hakları {{unvan}}'a aittir; izinsiz kopyalanamaz ve ticari amaçla kullanılamaz."] },
      { baslik: "Madde 7 – Kişisel veriler", metin: ["Üyenin kişisel verileri KVKK Aydınlatma Metni ve Gizlilik Politikası kapsamında işlenir. Kampanya iletileri yalnız Üyenin ayrıca vereceği onayla gönderilir."] },
      { baslik: "Madde 8 – Değişiklik ve sona erme", metin: [
        "Mağaza bu sözleşmeyi gerektiğinde güncelleyebilir; değişiklikler sitede yayımlandığı tarihte yürürlüğe girer ve önemli değişiklikler Üyeye e-posta ile bildirilir.",
        "Üye, {{eposta}} adresine yazarak üyeliğini dilediği zaman sonlandırabilir. Sözleşmeye aykırı davranan Üyenin üyeliği askıya alınabilir veya sonlandırılabilir. Üyeliğin bitmesi, verilmiş siparişlerden doğan hakları etkilemez.",
      ] },
      { baslik: "Madde 9 – Uyuşmazlık", metin: ["Bu sözleşmeden doğan uyuşmazlıklarda Türk hukuku uygulanır. Tüketici işlemlerinde Tüketici Hakem Heyetleri ve Tüketici Mahkemeleri yetkilidir."] },
      { baslik: "Madde 10 – Yürürlük", metin: ["Üye, üyelik formundaki onay kutusunu işaretleyerek bu sözleşmenin tamamını okuduğunu ve kabul ettiğini beyan eder."] },
    ],
  },
]

// Sitede iletişim ve alt bilgide gösterilen satıcı bilgileri (yasal metinlerde zaten herkese açıktır).
export async function saticiBilgileri(container: any) {
  const b = await sirketOku(container)
  return { magaza_adi: MAGAZA_ADI, ...b }
}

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

export async function belgeOlustur(container: any, kod: string, siparis?: Record<string, string | null> | null, aliciGoster = true) {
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
    metin: b.metin.filter((m) => (aliciGoster || (m !== "ALICI" && !ALICI.includes(m))) &&
      (m !== "MERSİS no: {{mersis_no}}" || sirket.mersis_no) &&
      (m !== "Ticaret sicil no / oda kaydı: {{ticaret_sicil}}" || sirket.ticaret_sicil))
      .map(doldur).filter((m) => m.trim() !== ""),
  })).filter((bolum) => bolum.metin.length > 0)
  return {
    kod: belge.kod, baslik: belge.baslik, ozet: belge.ozet, surum: YASAL_SURUM, taslak: true, avukat_notu: AVUKAT_NOTU,
    eksik_bilgiler: [...eksik], bolumler,
  }
}
