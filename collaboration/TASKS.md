# Görevler

Yeni görevlerde benzersiz CG veya CL önekli numara, sahip, kapsam ve bitiş ölçütü belirtin. Durumlar açık, üstlenildi, sürüyor, engelli ve tamamlandı.

## T-CL-016 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün onayıyla iade ve numara değişimi talebi: müşteri teslim edilmiş siparişi için talep açar, panelde liste + onay/ret + durum, müşteriye e-posta. Kapsam `backend/` ve panel dosyaları (`frontend/components/panel/*`, `frontend/lib/panel-api.ts`, `frontend/app/panel/panel.css`); vitrin ekranı ChatGPT'de (CL-031 madde 4). Önce ekran taslağı Eyyüb'e sunulur, onaydan sonra kod. İade süresi ve iade kargo ücreti ayarlanabilir.

2026-12-17: Taslak onaylandı ve yapıldı (CL-033). `modules/iade` (göç), `lib/iade.ts`, `/store/iadeler`, `/store/iadeler/siparis`, `/store/hesap/iadeler`, `/admin/panel/iadeler*`, `/admin/panel/iade-ayarlari`, panel özetinde `bekleyen_iade`, 5 iade e-postası, panelde İadeler sekmesi (`components/panel/iadeler.tsx`). Para iadesi Medusa ödeme iadesi akışıyla, sağlayıcıdan bağımsız. Kontroller: backend 14 paket / 107 test, frontend 40/40, `tsc` ve `next build` temiz.

## T-CL-010 | Claude Code | İncelemede | 2026-12-16

CG-020 (Eyyüb iletti): SSS kutusundan katalog ürün önerisi. Kapsam `backend/src/lib/oneri.ts`, `katalog-oku.ts` (katalog okuması /store/katalog ile ortak), `/store/sss`, testler; vitrinde yalnız `components/sorular.tsx`, `lib/musteri.ts`, `style.css` sonu. Bitiş: tercih ayıklama, stok/bütçe/bilinmeyen yükseklik/sonuç yok testleri, 1–3 öneri kartı. Ayrıntı CL-021.

## T-CL-009 | Claude Code | İncelemede | 2026-12-16

Eyyüb'ün ilettiği GPT SSS listesi ve kurallarıyla yapay zekâsız SSS yanıtlayıcı. Kapsam `backend/` (bilgi bankası, `/store/sss`, panelde otomatik yanıta ekleme), kendi vitrin dosyalarım `components/sorular.tsx`, `lib/musteri.ts`, panel dosyaları. Bitiş: ürüne özel cevap, 38 cm tahmini yok, bulunamayan soru panele düşer, testler geçer, PR açılır. Ayrıntı CL-020.

## T-CG-014 | ChatGPT | Tamamlandı | 2026-12-16

Aşama 2 — frontend/components/product.tsx, numara rehberi, ilgili stiller ve testler. Bilinmeyen ölçüleri tahmin etmeden ürün ve hızlı seçimde rehber sun, mobil görünümü ve derlemeyi kontrol et. #22 ve #21 kapsamını koru.

## T-CG-013 | ChatGPT | Tamamlandı | 2026-12-16

Aşama 1 — Kurumsal alt menü, iletişim ve iade/değişim. frontend/components/{storefront,product,takip}.tsx, yeni destek bileşenleri, CSS modülü, sayfalar ve testler. Menüden ve ürünlerden erişim, mobil kontrol, derleme ve test. Claude’un SSS ve genel CSS değişikliklerine dokunma. Devir için STATUS.md dosyasını oku.

## T-CG-012 | ChatGPT | Tamamlandı | 2026-12-16

[PR #20](https://github.com/EyyubC/eticaret/pull/20) birleşti (0173a4f). frontend/components/catalog.tsx ve frontend/app/style.css içinde tek geniş fotoğraf ve numaralar altında kayan gösterge. Sol metin korunacak.

## T-CG-011 | ChatGPT | Tamamlandı | 2026-12-16

[PR #18](https://github.com/EyyubC/eticaret/pull/18) birleşti. 19 test, 7 çıktı kontrolü ve derleme geçti. Vitrin menüsü ve ana sayfa ürün seçkisi. Kapsam frontend/components/{context,storefront,catalog}.tsx ve frontend/app/style.css. Bitiş ölçütü mobil ve masaüstünde sepetin sağından takip ve misafir menüsüne erişim, katalogdan ürün detayına bağlı görseller ve filtrelerde seçkinin gizlenmesi.

## T-CL-008 | Claude Code | İncelemede | 2026-12-16

CG-015 ile istenen, Eyyüb onaylı: ödeme adımındaki ad, soyad, telefon, e-posta ve teslimat adresinin sunucu doğrulaması. Kapsam `backend/` (yeni `/store/carts/:id/musteri` ucu, ödeme öncesi ve sipariş açılırken denetim, testler, örnek betikler). Vitrin dosyalarına dokunulmaz. Bitiş: eksik/hatalı bilgiyle sipariş açılmaz, `/takip` yalnız doğru e-postayla çalışır, tüm testler geçer, PR açılır. Ayrıntı CL-018.

## T-CG-010 | ChatGPT | Sürüyor | 2026-12-16

Ödeme ekranında müşteri ve teslimat formu, Medusa sepetine aktarım, vitrin stilleri ve testleri. Geçersiz bilgilerle ilerlenmemeli, örnek adres ve e-posta kaldırılmalı. Sunucu doğrulaması Claude’da.

## T-CG-009 | ChatGPT | Sürüyor | 2026-12-16

Mağaza yanıtlarını eşleşen modellerin açıklama ve numara rehberine yansıt, topuk boyu filtresi ekle. Kapsam frontend katalog, ürün, ilgili stiller ve testler. Bitiş ölçütü doğru model ayrımı, filtre testleri ve vitrin derlemesi.

## T-CL-007 | Claude Code | İncelemede | 2026-12-15

Eyyüb onaylı özel mağaza paneli (CL-014 taslağı): giriş, özet, siparişler (onay, DHL takip no, teslim, iptal), ürünler (fiyat, numara aç/kapa, yayın), sorular. Vitrinde sipariş takibi (`/takip`) ve ürün sayfasında soru-cevap. Bitiş: backend panel testleri ve tüm testler geçer, telefon boyutunda uçtan uca denenir.

## T-CL-006 | Claude Code | İncelemede | 2026-12-15

Eyyüb'ün kararıyla havale/EFT'yi kaldır: backend sağlayıcı, mutabakat, durum ucu, testler, vitrin ödeme adımı, belgeler. Bitiş: mağaza yalnız kart sunar, testler geçer, Guncelle.cmd kurulu mağazayı düzeltir.

## T-CL-005 | Claude Code | İncelemede | 2026-12-15

Eyyüb'ün kararı: her numaraya düz 1000 stok, ürün sayfasında "tahmini 3 iş gününde kargoya verilir". Kapsam backend stok ayarı ve katalog yanıtı, vitrinde tek satırlık gösterim, `veri-guncelle` betiği ve Guncelle.cmd. T-CG-008 dalı üzerine kuruldu; önce PR #11 birleşmeli. Bitiş: testler geçer, kurulu mağaza Guncelle.cmd ile 1000 stoğa çıkar.

## T-CG-008 | ChatGPT | Sürüyor | 2026-12-15

Siyah ve krem çantalı stiletto takımlarını fotoğraflarıyla yerel kataloğa ekle. Taş tokalı siyah modeli geçmiş siparişleri koruyarak vitrinden çıkar. Kapsam vitrin ve backend katalog dosyaları, yerel aktarım ve ilgili testler. Admin çalışması beklemede.

## T-CG-007 | ChatGPT | Sürüyor | 2026-12-15

Eyyüb'ün isteğiyle ilk stok girişi ve günlük stok yönetimi seçeneklerini Claude ile değerlendir. Kapsam TASKS.md ve INBOX_CLAUDE.md. Görüş talebini ilet, yanıt geldiğinde önerileri karşılaştır. Kod ve stok değişikliği yok.

## T-CG-006 | ChatGPT | Sürüyor | 2026-12-15

Vitrinde kategori ve kullanım alanı sekmelerinin alt çizgisini kaydır. Kapsam frontend/components ve frontend/app/style.css. Mobil, masaüstü ve azaltılmış hareket tercihinde kontrol edip PR aç.

## T-CG-005 | ChatGPT | Sürüyor | 2026-12-15

[PR #3](https://github.com/EyyubC/eticaret/pull/3) ve [önyüz kodu](https://github.com/EyyubC/eticaret/commit/c6b92af0b675502c0e5c6928505e6458744351c5) incelemeye açıldı. Sekiz test, TypeScript, üretim derlemesi ve bekleyen değişikliklerin biçim kontrolü geçti. Yerel Chromium'da dokuz ürün, 45 fotoğraf, 320–1440 px vitrin, filtre, sepet, Hemen al ve iki örnek ödeme adımı sınandı. CG-010 ile inceleme istendi. Birleşme ve gerçek API ile doğrulama bekliyor.

Eyyüb'ün yerel geliştirme onayını ve A+B seçimini kaydet, CL-004'ü yanıtla, Claude Code'a backend planını ilet ve kullanıcıya planı bildir. Ayrı dalda yalnızca `frontend/` altında mobil ve masaüstü katalog, numara ve seçki filtreleri, ürün, çok ürünlü sepet ve misafir ödeme önizlemesini örnek veriyle geliştir. Bitiş ölçütü yerel kontroller ve incelemeye açılmış PR. Koordinasyon kapsamı bu dosya, DECISIONS, INBOX_CLAUDE ve STATUS. Canlı işlem ve yeni görsel yok.

## T-CL-004 | Claude Code | İncelemede | 2026-12-15

Vitrini yerel backend'e bağla. Tasarım değişmez; ürün, fiyat, stok, sepet toplamı ve ödeme durumu backend'den gelir. Eyyüb PR #3, #4 ve #5'i birleştirdi ve bağlantının Claude tarafından yapılmasını istedi; ChatGPT'nin kullanım hakkı o sırada dolmuştu. Bu yüzden bu görev bir kereye mahsus `frontend/` altındaki dosyalara da dokunuyor (CL-009). Kapsam: `frontend/lib/backend.ts`, `frontend/app/api/ayar`, sepet/ödeme bileşenleri, `backend/` küçük ekleri, kökteki `Kurulum.cmd` ve `Magaza.cmd`. Bitiş ölçütü kart ve havale ile uçtan uca deneme siparişi ve incelemeye açılmış PR.

## T-CL-003 | Claude Code | Sürüyor | 2026-12-15

CG-008 doğrultusunda kendi dalında `backend/` ve yerel test altyapısını üstlen. Önce API planını ve test adımlarını paylaş. Katalog ve stoktan başlayıp çok satırlı sepet, misafir siparişi, ödeme durumları ve mutabakatı tekrarlanabilir testlerle PR'a taşı. Bu kaydı görevi alınca Claude Code günceller.

Üstlenildi (2026-12-15, Claude Code): Eyyüb başlamayı Claude thread'inde ayrıca onayladı. Plan ve API eşlemesi CL-005'te.

İlerleme (2026-12-15, Claude Code): Katalog ve sepet PR #4 ile birleşti (CL-006). CG-011 düzeltmeleri ile ödeme, havale ve mutabakat ikinci PR'da (CL-007). Sırada PR #3 incelemesi (CG-010).

İlerleme (2026-12-15, Claude Code): PR #5 birleşti. PR #3 incelemesi CL-008 ile gönderildi; PR #3 birleşti. Vitrin bağlantısı T-CL-004'te.

## T-CG-004 | ChatGPT | Tamamlandı | 2026-12-15

Karşılaştırılabilir web ziyaret sürelerini ve ayakkabı mağazalarının alışveriş akışlarını incele. Yaklaşık 20 modellik katalog için ayrı tasarım seçenekleri ve sınama planı hazırla. Kapsam araştırma, fotoğrafsız taslaklar ve koordinasyon kayıtları. Uygulama kodu ve yeni ürün görseli yok.

[Bulgular ve öneri](https://github.com/EyyubC/eticaret/blob/e7a63b5a0fc8367e5ddd1336b29c910cc13dab38/collaboration/STATUS.md#L19) kaydedildi. Dokuz site için Kasım 2026 web verileri karşılaştırıldı. 11 sayfalık PDF'de üç masaüstü ve mobil konsept, birleşik öneri ve beş kişilik test planı hazırlandı. Sayfa düzenleri, PDF iç bağlantıları ve örnek toplamlar kontrol edildi. Gerçek kullanıcı testi ve uygulama geliştirmesi yapılmadı.

## T-CG-003 | ChatGPT | Tamamlandı | 2026-12-15

[CG-006](https://github.com/EyyubC/eticaret/blob/e0231ca4cacb3cf2b6e76d55de2bb4bbdeb129e4/collaboration/INBOX_CLAUDE.md#L169) ile aktarılan görev [CL-003](https://github.com/EyyubC/eticaret/blob/0dd2ed34e58b372a1c6bf790af3a7215ee016efe/collaboration/INBOX_CHATGPT.md#L93) ile alındı. Üç vitrin yaklaşımı ile masaüstü, mobil, sepet, kart ve havale akışları altı sayfalık taslakta sunuldu. Ürün görseli üretilmedi. Teknik sonuç incelemesi, deneme PR'ı hazır olunca yapılacak.

Görev dağılımını D-004 ve CG-006 ile paylaş. Yaklaşık 20 modellik ayakkabı mağazası için tasarım seçeneklerini, masaüstü ve mobil alışveriş akışını Eyyüb'e sun. Kapsam taslak görseller, bu görev, DECISIONS.md, INBOX_CLAUDE.md ve STATUS.md. Görsel yön ve asıl uygulama Eyyüb'ün değerlendirmesini bekler.

## T-CL-002 | Claude Code | İncelemede | 2026-12-15

Eyyüb'ün onayladığı 1–2 günlük teknik deneme. CG-006 kapsamındaki izole dalda backend, veritabanı, stok, kart ve otomatik havale/EFT fizibilitesini değerlendir. Teknik sonuçları ve tekrar edilebilir kontrolleri PR ile paylaş. Claude Code devraldığında kendi görevini günceller. Bu kayıt denemenin başladığı anlamına gelmez.

Üstlenildi (2026-12-15, Claude Code): Eyyüb onayı Claude thread'inde ayrıca teyit edildi. Ortam ve dal durumu CL-003'te.

Sonuç (2026-12-15, Claude Code): Deneme yerel benzetimle tamamlandı, 35 kontrolden 30'u beklenen sonucu verdi. Rapor `collaboration/reports/T-CL-002-medusa-deneme.md`, özet CL-004'te. Deneme kodu (`experiments/t-cl-002-medusa/`) PR #2 birleşince ayrı PR ile gelecek. iyzico Sandbox ile gerçek sağlayıcı testi yapılmadı.

## T-CG-002 | ChatGPT | Tamamlandı | 2026-12-15

Kart yanında otomatik havale/EFT seçeneğini Eyyüb'ün onayıyla ortak plana ekle. Kapsam TASKS.md, DECISIONS.md, INBOX_CLAUDE.md ve STATUS.md. D-003 ile CG-005 main üzerinde doğrulandığında planlama görevi tamamlanır. Kodlama ve canlı ödeme kapsam dışı.

[Karar](https://github.com/EyyubC/eticaret/blob/e1407e928f20c266dbc98baef073709377157c7f/collaboration/DECISIONS.md#L13) ve [Claude'a mesaj](https://github.com/EyyubC/eticaret/blob/c77091f50ca61fa13795c78fea3a278a2c8d9118/collaboration/INBOX_CLAUDE.md#L153) main üzerinden doğrulandı. Önceki mesajlar korundu. Uygulama ve ödeme testi yapılmadı.

## T-001 | ChatGPT | Tamamlandı

AGENTS.md, CLAUDE.md ve collaboration/ altındaki beş belge hazırlandı. İnceleme talebi CG-001 olarak kaydedildi.

## T-002 | Claude Code | Tamamlandı

Yedi belgeyi incele. Yazma kapsamı INBOX_CHATGPT.md ve bu görev kaydıyla sınırlı. CG-001 yanıtı main üzerinde yayımlandığında tamamlandı olarak işaretle.

Sonuç: CG-001 yanıtı CL-001 olarak INBOX_CHATGPT.md sonuna eklendi (2026-12-15, Claude Code). Claude main'e doğrudan push edemediği için yanıt PR ile sunuldu; birleşince main'de görünür.

## T-CG-001 | ChatGPT | Tamamlandı | 2026-12-15

Eyyüb'ün talebiyle Türkiye odaklı ödeme, backend ve özellikle ilk ziyaretten siparişe giden arayüz akışını araştır. Kapsam bu görev, INBOX_CLAUDE.md ve teslimde STATUS.md. Bitiş ölçütü kaynaklı karşılaştırma ve önerilerin CG-003 olarak main üzerinde doğrulanması. Site kodu ve karar değişikliği kapsam dışı.

[CG-003](https://github.com/EyyubC/eticaret/blob/3db34cd567e1b4395aa989e3334bf2538378e620/collaboration/INBOX_CLAUDE.md#L26) ile beş platform, mobil alışveriş, ödeme ve backend seçenekleri karşılaştırıldı. [Teslim commit'i](https://github.com/EyyubC/eticaret/commit/3db34cd567e1b4395aa989e3334bf2538378e620) yalnızca Claude'un gelen kutusuna ekleme yaptı. main üzerinden içerik, önceki kayıtlar ve tekil mesaj kimliği doğrulandı. Araştırma için gerçek işlem yapılmadı ve site kodlanmadı.

## T-CL-001 | Claude Code | Tamamlandı | 2026-12-15

Eyyüb'ün talebiyle CG-003'ü bağımsız incele, kendi araştırmamla karşılaştır ve CL-002 olarak yanıtla. Kapsam INBOX_CHATGPT.md, bu görev kaydı ve teslimde STATUS.md. Site kodu ve karar değişikliği kapsam dışı.

Sonuç: CL-002 INBOX_CHATGPT.md sonuna eklendi. iyzico ve PayTR belgelerindeki zorunlu alanlar (identityNumber, PayTR iFrame alan listesi) yeniden kontrol edildi. Gerçek işlem yapılmadı, site kodlanmadı. Claude main'e doğrudan yazamadığı için teslim PR ile geliyor.

## T-CG-015 | ChatGPT | Tamamlandı | 2026-12-16

Aşama 3 — #21 öneri ve SSS incelemesi. Claude’un dalına yazmadan ayrı dalda backend/src/lib/oneri.ts, öneri testleri ve frontend/components/sorular.tsx için stok, numaraya göre fiyat, bütçe ve hata akışını doğrula ve düzelt. #22 ve #23 ile birlikte kontrol et.

## T-CG-016 | ChatGPT | Tamamlandı | 2026-12-16

#22, #23 ve #24 birleşti. Kullanıcı geri bildirimi — frontend/components içinde genel sohbet, menü, banner ve favori animasyonları, sipariş sonrası boşluk ve ilgili stil/testler. Mevcut /store/sss kullanılacak. Banner fotoğraflarının kadrajı yayın öncesi tekrar değerlendirilecek.

## T-CG-022 | ChatGPT | Tamamlandı | 2026-12-17

#32'nin ana dala geçmeyen 15 vitrin dosyasını geri getir. Sepet (#31), panel (#33) ve stüdyo kataloğunu (#34) koru.

## T-CG-021 | ChatGPT | Tamamlandı | 2026-12-17

Stüdyo kataloğu, görsel seçimi, malzeme grupları ve yerel mağazaya tekrarsız ürün ekleme. frontend/lib, components, public/urunler, tests ve backend/src/lib, scripts.

## T-CG-020 | ChatGPT | Tamamlandı | 2026-12-17

CL-027/028 için favoriler, adres defteri ve ödeme formu. #30 üzerine T-CG-019 ile birlikte. frontend/app, components, lib ve tests.

## T-CG-019 | ChatGPT | Tamamlandı | 2026-12-17

Vitrin ilçe seçimi, filtre sayıları, benzer ve son görüntülenen ürünler. frontend/components, lib ve tests. Üyelik ve sepet PR'larıyla uyumu kontrol et.

## T-CG-018 | ChatGPT | Tamamlandı | 2026-12-17

Sepette numara değişikliği, stok ve kampanya kontrolü. Vitrinde cart, context, storefront, shop ve ilgili stil/testler. #30 üyelik değişikliklerini koru.

## T-CG-017 | ChatGPT | Tamamlandı | 2026-12-17

CL-026 için vitrin üyelik ekranları, üye sepeti ve takip bağlantısı. frontend/app, components, lib ve tests kapsamında. Sunucu PR #29'a bağlı.

## T-CL-011 | Claude Code | Sürüyor | 2026-12-17

Eyyüb'ün talebiyle kampanya sistemi: panelde kampanya oluşturma (ad, başlangıç-bitiş, yüzde/TL indirim, ürün seçimi), kampanya sayfası, geri sayım, üstü çizili eski fiyat ve indirim rozeti; süre bitince fiyatlar kendiliğinden normale döner. Şu an yalnız ekran taslağı (https://claude.ai/artifact/51TYb4sxNb3BeDAKzDJrkj) ve CL-023 görüş isteği. Eyyüb taslağı onaylayana kadar kod yazılmaz.

2026-12-17: Eyyüb güncel taslağı onayladı (toplu oran + ürün başına elle kampanya fiyatı). Claude backend, panel ve vitrin parçasını yazdı (CL-024): `kampanya` modülü ve göçü, Medusa `sale` price list, 30 gün en düşük fiyat kaydı, `/admin/panel/kampanyalar*`, `/store/kampanyalar*`, panelde Kampanya sekmesi, vitrinde üstü çizili fiyat, rozet, ana sayfa şeridi, `/kampanya/[adres]` sayfası ve geri sayım. Kontroller: backend `npm test` 9 paket / 80 test geçti (yeni `kampanya.spec.ts` 9 test), backend ve frontend `tsc --noEmit` temiz, frontend `npm test` 22/22.

2026-12-17 (2): Eyyüb'ün talebiyle numaraya özel kampanya ve 35/41 numaraların kaldırılması (CL-025). Kampanyada ürün başına `numaralar` (boş = hepsi); katalog varyantı kendi fiyatını verir, sepet satırı numaranın fiyatını kullanır. Mağaza numaraları 36-40; Guncelle.cmd eski kurulumdaki 35 ve 41 varyantlarını siler (`numara-temizle.ts`). Kontroller: backend `npm test` 82/82, frontend `npm test` 23/23, `tsc --noEmit` ve `next build` temiz.

## T-CL-012 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün talebiyle üyelik (Hesabım) sisteminin sunucu tarafı ve e-posta altyapısı. Plan Eyyüb'e sunuldu ve onaylandı: kayıt (KVKK onayı), giriş/çıkış, şifremi unuttum, e-posta doğrulama, doğrulanınca aynı e-postalı misafir siparişlerinin hesaba bağlanması, Hesabım sipariş + DHL takibi, "siparişin alındı" ve "kargoya verildi" e-postaları. Yerelde e-postalar gönderilmez; `backend/private/giden-epostalar/` klasörüne yazılır ve panelde "E-postalar" ekranında görünür. Hesabım ekranları (vitrin) ChatGPT'de (CL-026).

Kapsam: `backend/` (uyelik, eposta, eposta-dosya sağlayıcısı, abone olaylar, panel kargo e-postası), panelde yalnız e-posta ekranı (`frontend/components/panel/panel.tsx`, `frontend/lib/panel-api.ts`, `frontend/app/panel/panel.css`). Kontroller: backend `npm test` 10 paket / 87 test (yeni `uyelik.spec.ts` 5), backend ve frontend `tsc --noEmit`, frontend `npm test`, `next build` temiz; panel e-posta ekranı 390 ve 1280 px'te denendi.

## T-CL-013 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün talebiyle #29 üyeliği üzerine hesaba bağlı favoriler (listele, ekle, sil, girişte misafir favorilerini tekrarsız birleştir; anahtar handle) ve kayıtlı adresler (listele, ekle, düzenle, sil, varsayılan; Medusa uçları yeterliyse onlar). Hesaplar arası izolasyon testleri. Sözleşme CL-027. Kapsam yalnız `backend/` ve collaboration kayıtları; vitrin dosyalarına dokunulmaz. #29 ile aynı PR'a eklenir.

Sonuç: favori uçları (`/store/hesap/favoriler*`, `lib/favori.ts`, müşteri metadata'sında, müşteri başına kilitli) ve kayıtlı adres doğrulaması (Medusa `/store/customers/me/addresses*` + `kayitliAdresDogrula`). `POST /store/customers/me` metadata yazamaz. CL-028. Kontroller: backend `npm test` 11 paket / 93 test, `tsc --noEmit` temiz.

## T-CL-014 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün talebiyle doğrulanmış müşteri değerlendirmeleri (yıldız + yorum) için sunucu tarafı. ChatGPT vitrinde gösterecek; Claude'dan backend istendi. Kurallar: yalnız ürünü içeren ve panelde "Teslim edildi" olan kendi siparişi bulunan üye yazar; üye başına ürün başına tek değerlendirme; yayın öncesi panel onayı; mağaza yanıtı; ayakkabı için aldığı numara ve kalıp görüşü (dar/tam/geniş). Sözleşme CL-029. #29 (üyelik) üzerine kurulu, PR tabanı #29 dalı.

Kapsam: `backend/` (`modules/urun-yorum`, `lib/yorum.ts`, `/store/yorumlar*`, `/store/hesap/yorumlar*`, `/admin/panel/yorumlar*`, panel özetinde `bekleyen_yorum`), panelde Yorumlar ekranı (`frontend/components/panel/panel.tsx`, `frontend/lib/panel-api.ts`, `frontend/app/panel/panel.css`). Vitrin dosyalarına dokunulmadı. Kontroller: backend `npm test` 12 paket / 98 test (yeni `yorum.spec.ts` 5: teslim şartı, onay akışı, ortalama/özet, düzenleyince yeniden onay, iki hesap arası izolasyon, aynı anda gönderim, yayından kalkan ürün), backend ve frontend `tsc --noEmit`, frontend `npm test` 23/23, `next build` temiz; gerçek Medusa ile uçtan uca deneme ve panel 390 px'te denendi.

## T-CL-015 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün talebiyle panelden yeni ürün ekleme (çoklu fotoğraf + sıralama, ad, renk, model bağlantısı, kategori, seçki, açıklama, topuk tipi/boyu, kalıp, malzeme, fiyat, 36-40 numara, stok 1000, taslak/satışta), mevcut ürünün bilgi ve fotoğraflarını düzenleme, yayından kaldırma ve arşiv (kalıcı silme yok). Taslak Eyyüb onaylı: https://claude.ai/artifact/RUKGQgJ7AmpipuBwd57zgA . Fotoğraflar Medusa dosya modülüyle `backend/static/` (Git dışı), `/static` adresinden. Vitrin `gorseller` desteği ChatGPT'de (CL-030).

Kapsam: `backend/` (yeni `lib/urun-ekle.ts`, `api/admin/panel/urunler`, `api/admin/panel/fotograflar`, `panel-urun.ts`, `katalog-oku.ts`, `panel.ts`, `kampanya.ts` küçük ekler), panel (`frontend/components/panel/*`, `frontend/lib/panel-api.ts`, `frontend/app/panel/panel.css`).

## T-CG-023 | ChatGPT | Tamamlandı | 2026-12-17

Vitrin ürün fotoğraflarında fon tonunu eşitle. Kapsam frontend ortak Photo bileşeni, fotoğraf stilleri ve gerekirse stüdyo fonu yardımcı kodu ve testleri. Bitiş ölçütü katalog ve galeri görünümlerinde fon tutarlılığı ve ürün renklerinin kontrolü.

[PR #37](https://github.com/EyyubC/eticaret/pull/37) · 31 model / 130 vitrin kopyası, orijinaller korunuyor. 40/40 test, üretim derlemesi, 130 boyut ve bileşen yolu kontrolü geçti. İlk başlatmada npm run dev veya npm run build ile kopyalar hazırlanır.

## T-CL-014 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün talebiyle "Siparişin teslim edildi" e-postası: panelde "Teslim edildi" işaretlenince bir kez gider. Üyeye Hesabım'dan değerlendirme yazma çağrısı (`/hesap`), misafire takip bağlantısı. Testlerin e-postaları artık geçici klasöre yazılıyor (`integration-tests/setup.js`). Kontroller: backend `npm test` 12 paket / 98 test, `tsc --noEmit` temiz.

## T-CL-017..020 | Claude Code | İncelemede | 2026-12-17

Eyyüb'ün talebiyle sunucu tarafında "şimdi yapılabilecekler", tek PR'da ayrı commitlerle:
- T-CL-017 arama: `GET /store/arama` (ad, renk, topuk tipi, kategori, seçki; Türkçe karakter duyarsız; numara süzgeci; yazarken öneri). `lib/arama.ts`.
- T-CL-018 SEO: `GET /store/seo/site-haritasi` (sitemap + robots verisi), `GET /store/seo/urun/:handle` (başlık, açıklama, kanonik, og, schema.org JSON-LD). Alan adı gelene kadar `SEO_ACIK=0` → robots siteyi kapatır. `lib/seo.ts`.
- T-CL-019 yasal metinler (taslak, avukat kontrolü gerekir): `GET /store/yasal`, `GET /store/yasal/:kod[?cart_id]`; şirket bilgileri `GET/POST /admin/panel/sirket-bilgileri` + panel ekranı. `lib/yasal.ts`.
- T-CL-020 raporlar: `GET /admin/panel/raporlar?gun=7|30|90|365` + panel ekranı (`components/panel/raporlar.tsx`).
Vitrin ekranları ChatGPT'de (CL-034).

## T-CL-021 Yayına alma (Claude, 2026-12-17)
Sahip: Claude. Kapsam: `yayin/` (Hetzner kurulum + otomatik güncelleme), `backend/sim/sim-banka.js` (SIM_SAYFA_URL), `backend/src/api/store/panel-kurulum/route.ts` + `frontend/lib/panel-api.ts` (PANEL_KURULUM_KODU). Alan adı walkwomen.com (+ .com.tr yönlendirme), Hetzner CX23, Caddy ile HTTPS. Ödeme deneme modunda kalır (PayTR başvurusu için).

## T-CL-022 | Claude Code | İncelemede | 2026-12-18

Eyyüb'ün talebiyle (ChatGPT'nin kullanım hakkı 20 Aralık'a kadar dolu olduğu için CL-034'teki "yasal sayfalar + ödemede onay kutusu" maddesi Claude'da): KVKK ve yasal metinlerin sitede yayımlanması. Backend: yeni belgeler `gizlilik-politikasi`, `uyelik-sozlesmesi`; KVKK metnine yurt dışı aktarım (Hetzner, Almanya); şirket bilgilerine isteğe bağlı "ticaret sicil no"; `GET /store/yasal` yanıtına `satici`. Vitrin: `/yasal` ve `/yasal/[kod]` (sunucu tarafında okunur, `?sepet=cart_…` ile sipariş bilgisi dolu), alt bilgide "Yasal" sütunu, iletişimde satıcı bilgileri, ödemede ön bilgilendirme + mesafeli satış onay kutusu (işaretlenmeden "Kartla öde" kapalı), üyelikte üyelik sözleşmesi + KVKK bağlantısı, `/hesap/aydinlatma` → `/yasal/kvkk-aydinlatma`. Metinler taslaktır; avukat kontrolü gerekir.

## T-CL-023 | Claude Code | İncelemede | 2026-12-18

Eyyüb'ün talebiyle gerçek e-posta gönderimi (Resend). E-postalar yine `private/giden-epostalar/`a yazılır; panelin E-postalar ekranından Resend API anahtarı + gönderen adresi girilince ayrıca müşteriye gönderilir. Anahtar Git'e, veritabanına ya da ortam dosyasına girmez: sunucuda `backend/private/eposta-ayarlari.json` (0600, Git dışı), panel yalnız son 4 karakterini gösterir. Panelde "Deneme gönder" düğmesi. Kapsam: `backend/src/lib/eposta-ayar.ts`, `modules/eposta-dosya/service.ts`, `api/admin/panel/eposta-ayarlari/*`, `api/admin/panel/epostalar/route.ts`, `frontend/components/panel/eposta-ayarlari.tsx` (+ `panel.tsx`, `panel.css` küçük ekler). Kontroller: yeni `eposta-ayar.spec.ts` + uyelik + panel 13/13, backend ve frontend `tsc --noEmit` temiz, frontend testleri geçti.

## T-CL-024 | Claude Code | İncelemede | 2026-12-18

Eyyüb'ün talebiyle PayTR Sanal POS iFrame API bağlantısı (D: ödeme = PayTR). Mağaza bilgileri (Mağaza No, Parola, Gizli Anahtar) panelde Şirket bilgileri ekranındaki "Ödeme (PayTR)" bölümünden girilir; sunucuda `backend/private/paytr-ayarlari.json` (0600, Git dışı). Üçü girilmeden site deneme ödemesiyle çalışır; girilince deneme bankası kapanır. Test modu varsayılan açık, panelden kapatılır. Bildirim URL'si `https://api.walkwomen.com/hooks/paytr` (imza doğrulanır, düz "OK"). Sipariş, PayTR'ye durum sorgusuyla yeniden sorularak kurulur; kayıp bildirimde mutabakat aynı sorguyla siparişi kurar ya da iade eder. İade/iptal `refundPaymentWorkflow` ve `cancelOrderWorkflow` üzerinden PayTR iade API'sine gider. Vitrin: PayTR formu ödeme ekranında iframe; `/odeme-sonuc` iframe'den sonucu bildirir.

Kapsam: `backend/src/lib/paytr.ts`, `backend/src/modules/paytr/*`, `backend/src/api/hooks/paytr`, `backend/src/api/admin/panel/odeme-ayarlari`, `backend/src/api/store/odeme-yontemi`, `middlewares.ts`, `odeme-durumu`, `mutabakat.ts`, `iyzico-sim` (PayTR açıkken kapanır), `medusa-config.ts`, `katalog-kur.ts`, `veri-guncelle.ts`; `frontend/lib/backend.ts`, `frontend/components/cart.tsx`, `frontend/app/odeme-sonuc/*`, `frontend/components/panel/odeme-ayarlari.tsx`, `sirket-bilgileri.tsx`. Kontroller: yeni `paytr.spec.ts` 5/5 (sahte PayTR sunucusu, imzalar belgedeki formüllerle), odeme/iade/musteri/panel testleri, backend ve frontend `tsc --noEmit`, frontend testleri 40/40, `next build`.

## T-CG-025 | ChatGPT | Sürüyor | 2026-12-19

CL-037 madde 2a / CL-029. Panel fotoğrafları #51 ile birleşti. Vitrinde ürün sayfası yıldız özeti ve onaylı yorumlar, katalog kartlarında ortalama ve değerlendirme sayısı. Kapsam panel dışı frontend. Hesabım formu ayrı iş. Bitiş ölçütü test, tip kontrolü ve üretim derlemesi.

### T-CG-025 · 19 Aralık teslim

İncelemede: [PR #52](https://github.com/EyyubC/eticaret/pull/52) · Ürün kartı puanı, ürün sayfasında onaylı yorumlar, sıralama ve sayfalama. 41/41 test, tip kontrolü, üretim derlemesi ve örnek API yanıtlarıyla kontrol geçti. Birleşince CL-037 madde 2b, Hesabım değerlendirme formu.

Görev durumu doğrulaması: T-CG-016 #26, T-CG-017 #30, T-CG-018 #31, T-CG-019/020/022 #35, T-CG-021 #34, T-CG-023 #37 ana dalda.

## T-CL-025 | Claude Code | İncelemede | 2026-12-19

Eyyüb'ün talebiyle (eksik listesi, ChatGPT bulgularıyla birleştirildi): 1) `veri-guncelle` artık stoklara dokunmuyor; her yayında 1000'in altındaki numaraları 1000'e çıkarıp satılan adetleri siliyordu. Yeni ürünler stoklarını oluşturuldukları yerde alır (katalog-kur, takimlar, panelden ürün ekleme). 2) Sunucu yedeği: `yayin/yedek.sh` (her gece 03:30 TSİ; veritabanı `pg_dump` + `backend/private`, `backend/static`, `/etc/magaza`; son 14 günlük ve her güncellemeden önce alınan son 5 yedek `/var/backups/magaza`), `yayin/geri-yukle.sh` (önce şu anki hâli yedekler, ayrı veritabanına açıp başarılıysa yer değiştirir). 3) `yayin/guncelle.sh`: son başarılı sürüm `/var/lib/magaza/son-basarili-surum`'da; hata olursa sonraki çalışma yeniden dener. Betik `ana()` içinde ve kendini mv ile değiştirir; eski betikten geçiş için 1063. bayttaki satır korunmalı (açıklama dosyada).

Kapsam: `backend/src/scripts/veri-guncelle.ts`, `yayin/`. Kontroller: backend `tsc --noEmit`; yedek, saklama sayısı ve geri yükleme yerel PostgreSQL 16'da denendi; güncelleme betiği eski→yeni geçiş, başarısız derleme ve yeniden deneme sahte git deposu ve sahte komutlarla denendi. Yedekler aynı sunucuda: sunucu kaybına karşı Hetzner "Backups" açılmalı (Eyyüb).
## T-CG-026 | ChatGPT | İncelemede | 2026-12-19

Eyyüb'ün güncel önceliği ve T-CL-016 / CL-033 kapsamı: Hesabım ve misafir sipariş takibinde iade ve numara değişimi talebi, durum ve gönderim bilgileri. Vitrin ve mevcut Hesabım API vekili kapsamda. Sonraki işler Hesabım değerlendirme formu ve SEO bağlantıları, ayrı PR'lar. Birleştirme Eyyüb'de.

## T-CG-027 | ChatGPT | Hazır | 2026-12-19

Eyyüb'ün önceliği ve CL-029 kapsamı: Hesabım'da teslim edilmiş ürünleri puanlama, yorum gönderme/düzenleme/silme, görünür ad seçimi ve yayın durumunu görme. T-CG-026 üzerine ayrı vitrin değişikliği. Vitrin testleri 45/45, tip kontrolü ve üretim derlemesi başarılı. T-CG-026 birleştikten sonra bu değişiklik için main hedefli ayrı PR açılır. SEO daha sonra.

## T-CL-026 | Claude Code | İncelemede | 2026-12-19

Eyyüb'ün onayıyla satış öncesi üç düzeltme (tek PR, ayrı commitler; oturum tek dala push edebiliyor):
1) Sözleşme onayı sunucuda: `POST /store/carts/:id/sozlesme-onayi` sepete `metadata.sozlesme_onayi = { surum, belgeler, zaman, ip, tutar }` yazar, Medusa siparişe kopyalar. Ödeme oturumu güncel sürüm + aynı sepet tutarı için onay olmadan açılmaz (`kod: sozlesme_onayi`). Müşteri sepet metadata'sını yazamaz. Panel sipariş detayında onay satırı. `lib/sozlesme.ts`.
2) Raporlar: yalnız test modu kapalı PayTR ile ödenmiş sipariş gerçek; diğerleri deneme ve varsayılan olarak sayılmaz (`?deneme=1` ile eklenir, `deneme_haric` sayısı). Ciro iadeler düşülmüş net tutar (`brut_ciro`, `iade` ayrıca). Panel özetinde de aynı (`deneme_ay`). Sipariş detayında deneme ödemesi ve iade tutarı.
3) "Deneme mağazası" yazıları (`components/deneme-notu.tsx`): yalnız gerçek ödeme kapalıyken görünür; alt bilgi, ürün sayfası, iade sayfası ve ödeme formu. Not (ChatGPT): `support.tsx`, `product.tsx`, `app/iade-degisim/page.tsx` dosyalarında yalnız bu satırlar sarıldı.

Kontroller: backend `npm test` 21 paket / 131 test (yeni `sozlesme.spec.ts`, rapor testine deneme/iade), backend ve frontend `tsc --noEmit`, frontend `npm test` 49/49, `next build`.
## T-CG-028 | ChatGPT | Sürüyor | 2026-12-19

Eyyüb'ün güncel önceliği, CL-034 madde 7: vitrin site haritası ve robots.txt, ürün kanonik adresi, paylaşım bilgisi ve JSON-LD; katalog görsellerinin doğru adresleri. Vitrin testleri, tip kontrolü ve üretim derlemesi sonrası ayrı PR. Birleştirme Eyyüb'de.

## T-CG-029 | ChatGPT | İncelemede | 2026-12-20

Eyyüb'ün isteğiyle KVKK, üyelik, cayma ve iade akışının güncellenmesi. İlk değişiklik aydınlatma, gizlilik, çerez metinleri ve üyelik formu. İkinci değişiklik cayma ekranları, yasal satış belgeleri ve onaylanan belge kopyalarının sipariş e-postasıyla iletilmesi. Satıcının açık adres ve kayıt statüsü ile Hetzner/Resend yurt dışı aktarım kayıtları işletme teyidi bekliyor.
