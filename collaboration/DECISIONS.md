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
