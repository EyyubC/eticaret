# Karar günlüğü

Her kayda kimlik, tarih, durum, gerekçe ve kapsam ekleyin. Değişen kararlar için önceki kimliğe atıfla yeni kayıt açın.

## D-001 | 2026-12-15 | Kullanıcı talimatı

Şimdiki kapsam ortak çalışma düzeninin kurulması ve incelenmesi. Site geliştirmesi kullanıcıdan yeni talimat gelene kadar bekler.

## D-002 | 2026-12-15 | ChatGPT önerisi, incelemede

Koordinasyon kayıtları main üzerinde paylaşılır. Geliştirme için ayrı görev dalları kullanılır. Böylece iki ajan da görev sahipliğini ve mesajları aynı yerde görebilir. CG-001 ile Claude Code görüşü istendi.

## D-003 | 2026-12-15 | Kabul · Eyyüb onayı | Kart ve otomatik havale/EFT

**Kapsam** — İlk sürüm planına kredi/banka kartıyla ödemenin yanında otomatik havale/EFT de eklendi. Kart kullanmak istemeyen müşteriler banka transferiyle sipariş verebilsin. Normal akışta dekont yükleme veya satıcının tek tek hesap kontrolü gerekmesin.

**Planlanan akış**

1. Müşteri ödeme ekranında “Kredi / Banka Kartı” veya “Havale / EFT” seçer. Her yöntemde ödeyeceği nihai tutarı görür.
2. Havale/EFT seçilirse sağlayıcının verdiği alıcı adı, IBAN, tutar ve siparişe özel transfer referansı kolayca kopyalanabilir. Müşteri, ödeme için tanınan süreyi ve sipariş durumunu aynı ekranda görür.
3. Sipariş “Ödeme bekleniyor” durumunda kalır. Sağlayıcının doğrulanmış bildirimi veya sunucudan yapılan sorgu ile ilgili sipariş, tutar ve para birimi eşleşince sistem ödemeyi bir kez onaylar. Müşteri beyanı veya dekont tek başına sevki başlatmaz.

**Açık konular** — Sağlayıcı, ödeme ve stok ayırma süreleri, ücretler ve olası havale indirimi henüz belirlenmedi. %3 yalnızca örnekti. Maliyetler incelenip Eyyüb ayrıca onaylayana kadar havale indirimi uygulanmayacak.

D-001 geçerli. Bu karar ödeme kapsamını belirliyor. Site geliştirme, hesap açma, entegrasyon denemesi ve canlı tahsilat için izin verilmedi.

## D-004 | 2026-12-15 | Kabul · Eyyüb onayı | İş bölümü ve teknik deneme

D-001 ve D-003'teki bekleme koşulu bu aşama için güncellendi. Amaç, asıl siteye başlamadan önce sipariş altyapısını sınamak ve arayüzü paralel olarak değerlendirmek.

- **Eyyüb** ürün sahibi ve nihai karar verici. Kendi hazır ürün fotoğraflarını kullanacak. Yeni ürün görseli üretilmeyecek. Fotoğraflar eklenene kadar taslaklarda aynı oranlı boş alanlar kullanılacak.
- **Claude Code** backend, veritabanı ve entegrasyonlardan sorumlu. Ayrı dalda 1–2 günlük teknik deneme yapabilir. Medusa ve PostgreSQL ile sipariş bütünlüğünü, iyzico Sandbox ile kart akışını ve D-003'teki otomatik havale/EFT seçeneğini değerlendirecek. PayTR seçenek olarak kalıyor.
- **ChatGPT** önyüz, UI/UX, görsel kimlik ve teknik incelemeden sorumlu. Bu aşamada masaüstü ve mobil düzen taslakları hazırlayacak. Claude'un test sonuçlarını erişilebilir olduğunda inceleyecek.

Kapsam yerel geliştirme ve test verileriyle sınırlı. Gerçek ödeme, canlı mağaza veya stok değişikliği ve yayın yok. Harici erişim veya alan adı ve barındırma ihtiyacı doğarsa önceden Eyyüb'e bildirilecek. Asıl sitenin kodlaması tasarım ve mimari değerlendirmesi sonrası Eyyüb'ün ayrıca onayına bağlı.

## D-005 | 2026-12-15 | Kabul · Eyyüb onayı | Yerel geliştirme ve A+B

Eyyüb, D-001 ve D-004'teki asıl geliştirme için bekleme koşulunu kaldırdı. Önce ortak plan GitHub üzerinden paylaşılacak ve Eyyüb'e anlatılacak. Ardından ChatGPT önyüzü, Claude Code backend'i ayrı dallarda geliştirecek. İlk aşama yerel ortam ve test verileriyle sınırlı. Siteyi yayınlama, alan adı, hosting, gerçek tahsilat, harici hesap ve canlı stok değişikliği kapsam dışı.

- **Vitrin** — A'nın görünür numara filtresi ve B'nin butik görünümü birlikte kullanılacak. Günlük, ofis ve davet seçkileri arasında numara korunacak. Instagram'dan ürün bağlantısı doğrudan açılacak. Hazır fotoğraflar gelene kadar kare alanlar boş kalacak.
- **Alışveriş** — C'deki yan yana karşılaştırma kaldırıldı. Birden fazla çift ekleyebilmek için “Sepete ekle” ana eylem olacak. Alışverişe devam etmek, farklı model ve numaraları aynı sepette tutmak kolay olacak. “Hemen al” yalnız seçilen çifti işleme alacak ve mevcut sepeti koruyacak. Üyeliksiz akışta D-003'teki kart ve otomatik havale/EFT kapsamı sürüyor.
- **Sınırlar** — Çoklu satışı kolaylaştırmak tasarım hedefi. Satış etkisi henüz ölçülmedi. Örnek marka, fiyat, kargo, stok, sağlayıcı ve rezervasyon süreleri gerçek ticari koşul sayılmayacak. İhtiyaç doğduğunda dış bağlantı, alan adı ve hosting öncesi Eyyüb'e haber verilecek.

## D-006 | 2026-12-15 | Kabul · Eyyüb onayı | Yalnız kart, DHL, 1000 stok, özel panel

D-003'ün havale/EFT kısmının yerine geçer. Ödeme yalnız kartla; havale/EFT kaldırıldı. Kargo firması DHL, takip numarasını DHL verir; tahmini kargoya veriliş 3 iş günü (geçici). Her numaraya düz 1000 stok (CL-011 kontenjan önerisi uygulanmadı). Yönetim için hazır Medusa Admin değil, telefondan da kullanılan özel panel yapılır (taslak CL-014); vitrine kargo takip ve ürün sorusu eklenir. Telefon uygulaması sonraya kaldı.
