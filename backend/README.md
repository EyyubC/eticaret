# eticaret backend (yerel)

Medusa 2.24 + PostgreSQL. Bu aşama yalnızca yerel geliştirme ve test verisi içindir (D-005, T-CL-003). Gerçek ödeme, canlı stok, dış bağlantı ve yayın yok.

## Çalıştırma

Windows'ta en kolay yol kök klasördeki `Kurulum.cmd` ve `Magaza.cmd` dosyalarıdır ([../BASLA.md](../BASLA.md)). `Kurulum.cmd`, `scripts/kurulum.mjs` ile `.env` dosyasını yazar, veritabanını açar, tabloları kurar ve kataloğu yükler.

Gerekenler:

- Node 20 veya üstü.
- Bilgisayarda PostgreSQL 16 (`postgres` kullanıcısı, `localhost:5432`).
- Redis isteğe bağlı (aşağıda).

Komutlar Windows (PowerShell'de `npm.cmd`), macOS ve Linux'ta aynıdır. bash ya da ortam değişkeni gerekmez.

```
cd backend
copy .env.template .env        (macOS/Linux: cp .env.template .env)
npm install
createdb -h localhost -U postgres eticaret_backend
npx medusa db:migrate
npm run seed        → katalog + .yerel.json (yayın anahtarı, bölge)
npm run veri-guncelle → kurulu mağazada yeni kartları ekler, stoğu 1000'e tamamlar (Guncelle.cmd çağırır)
npm run sim         → ayrı pencerede: ödeme benzetimi, http://127.0.0.1:9500
npm start           → ayrı pencerede: Store API, http://127.0.0.1:9000
npm run ornekler    → isteğe bağlı: ornekler/ altına örnek yanıtlar
npm test            → entegrasyon testleri (her dosya kendi geçici veritabanını kurar)
```

- **Deneme bankası sayfaları:** Kart oturumundaki `paymentPageUrl` (`/cf/page/<token>`) tarayıcıda "Ödemeyi onayla / Reddet" sayfasıdır. Havalede `odeme-durumu` yanıtındaki `havale.deneme_sayfasi` (`/havale/page/<referans>`) "Havaleyi gönder" sayfasıdır. İkisi de bildirimi imzalı gönderir.
- **Erişim:** API ve benzetim bankası yalnız bu bilgisayarın geri döngü adresini (`127.0.0.1`) dinler; ağdaki başka cihazlardan erişilemez. Gerçek ödeme, canlı stok ve dış bağlantı yoktur.
- **Yayın anahtarı:** Vitrin her istekte `x-publishable-api-key: <.yerel.json içindeki publishable_key>` başlığını gönderir.
- **CORS:** `http://localhost:3000` ve `http://127.0.0.1:3000` için açık.
- **Redis (isteğe bağlı):** `.env` dosyasına `REDIS_URL=redis://localhost:6379` eklenirse olay kuyruğu, iş akışı motoru ve kilitler Redis'e taşınır. O zaman sunucu ödeme bildirimi işlenirken yeniden başlasa da bildirim kaybolmaz. Redis yoksa bellek içi modüller kullanılır; kayıp bildirimi dakikalık mutabakat işi toplar.

## Test kataloğu

`src/lib/katalog-verisi.ts` dosyası, Eyyüb'ün fotoğraflarındaki 9 kartı içerir (CG-009). **Her kart ayrı bir üründür**; kart adresi ürünün `handle` değeridir (`/urun/<handle>`). Aynı modelin renkleri `model` alanıyla bağlıdır ve `diger_renkler` içinde döner.

| Kategori | Kartlar | Seçkiler |
|---|---|---|
| Klasik | `blok-krem`, `blok-siyah` | günlük, ofis |
| Stiletto | `kalp-krem`, `kalp-siyah` | davet, ofis |
| Stiletto | `sivri-kahve` | ofis, davet |
| Stiletto | `tas-tokali-siyah` | davet |
| Çantalı takım (ayakkabı + çanta tek satır, tek fiyat) | `sampanya-takim`, `gumus-takim`, `antrasit-takim` | davet |

- **Numaralar:** 35–41 (deneme aralığı).
- **Örnek değerler:** Ad, fiyat, stok ve KDV oranı (%10) örnektir. Gerçek topuk cm, kalıp ve malzeme bilinmiyor; bu alanlar `null` döner.
- **Görsel:** Backend görsel tutmaz, `gorsel` `null` döner. Fotoğraflar vitrinde `frontend/public/urunler/<handle>/` altındadır.
- **Tükenmiş numara:** `BLK-KRM-35`. **Son çift:** `KLP-SYH-38`. Diğer numaralar 3'er adet.
- **Fotoğrafsız ürün:** Yalnız `fotografsiz.spec.ts` testinde eklenir.
- **Kargo:** Sabit 49 TL, KDV dahil, sepet başına bir kez.

## Vitrin için uçlar

Tutarlar TL cinsinden sayıdır (1299 = 1.299,00 TL), kuruş değildir. `tax_total` küsuratlı gelebilir; gösterirken yuvarlayın.

| Uç | Ne için |
|---|---|
| `GET /store/katalog` | Liste ve filtre. Parametreler: `numara`, `renk` (slug), `secki`, `kategori` (`klasik`/`stiletto`/`takim`), `topuk_tipi`, `kalip`, `stokta=1`, `handle`. Her kart için `kart_handle`, `model`, `kategori`, `renk`, `diger_renkler`, `seckiler`, `topuk_tipi`, `icerik` ve varyantlar (`id`, `sku`, `numara`, satılabilir `stok`, `son_cift`, KDV dahil TL `fiyat`). Ayrıca vitrin filtre listeleri. |
| `GET /store/products?handle=…` | Standart Medusa ürün yanıtı. `fields=*variants.calculated_price,+variants.inventory_quantity` ile aynı fiyat ve stok gelir. |
| `POST /store/carts` | Üyeliksiz sepet (`region_id`, `email`, `shipping_address`). |
| `POST /store/carts/:id/line-items` | Ekle. Aynı varyant adedi artırır, farklı numara ayrı satırdır. Stok yoksa `400 insufficient_inventory`. Fiyat gönderilemez. |
| `POST /store/carts/:id/line-items/:satir` | Adet değiştir (stok aşılırsa `400 insufficient_inventory`). |
| `POST /store/carts/:id/kontrol` | Satır bazlı denetim: `ok`, `stok_yetersiz` (`mevcut` ile), `tukendi`, `fiyat_degisti` (`guncel_fiyat` ile), `fiyat_yok`. Bir satırdaki tüm sorunlar `sorunlar` dizisinde. `uygun` yalnız sepet boş değil, tamamlanmamış ve tüm satırlar `ok` ise true; değilse `neden` (`sepet_bos`, `sepet_tamamlandi`, `satir_sorunu`). Sepeti değiştirmez. |
| `GET /store/shipping-options?cart_id=…`, `POST /store/carts/:id/shipping-methods` | Kargo seçimi. |
| `POST /store/payment-collections`, `…/payment-sessions` | Ödeme oturumu. `provider_id`: kart `pp_iyzico-sim_iyzico-sim` (yanıtta `data.paymentPageUrl`) veya havale `pp_havale-sim_havale-sim` (yanıtta `data.iban`, `receiver`, `amount`, `reference`, `deadline`). |
| `POST /store/carts/:id/complete` | Kartta ödeme sağlayıcıda tamamlanmadan sipariş oluşmaz. Havalede sipariş "ödeme bekleniyor" olarak hemen oluşur ve stok ayrılır. |
| `GET /store/carts/:id/odeme-durumu` | Dönüş ve takip sayfası için: `durum` = `bekliyor` / `onaylandi` / `suresi_doldu` / `incelemede` / `iade` / `hata`. Havale bilgisi ve sipariş özeti de gelir. Müşterinin dönüşü ödeme kanıtı sayılmaz; durum sunucuda hesaplanır. |

**"Hemen al":** Ayrı bir sepet açılır ve o sepet tamamlanır. Asıl sepetin id'si vitrinde ayrı saklanır; testte asıl sepetin satırları ve toplamı değişmeden kalıyor.

Örnek yanıtlar: [ornekler/api-yanitlari.json](ornekler/api-yanitlari.json). Kısaltılmamış 9 kart: [ornekler/katalog-tam.json](ornekler/katalog-tam.json).

## Ödeme benzetimi ve mutabakat

Kart ve havale gerçek sağlayıcıya bağlı değildir. `sim/sim-banka.js`, iyzico Checkout Form ve otomatik havale/EFT davranışını taklit eder. Gerçek iyzico Sandbox için hesap ve ağ izni gerekir.

- **Sağlayıcılar** (`src/modules/iyzico-sim`, `havale-sim`):
  - Bildirim imzası doğrulanır.
  - Bildirimdeki duruma güvenilmez; sağlayıcıya yeniden sorulur.
  - Tutar kuruş düzeyinde karşılaştırılır.
  - Kart bildirimi `successful` olarak işlenir. Böylece sipariş kurulamazsa Medusa kendi telafi adımıyla iade eder.
- **Mutabakat** (`src/lib/mutabakat.ts`, dakikada bir; `POST /admin/mutabakat` ile hemen):
  1. Para alınmış ama sipariş yoksa önce siparişi kurar (kayıp bildirim).
  2. Kuramazsa bir kez iade eder. `odeme_izleme` kaydı ve oturum kilidi aynı tahsilatın iki kez iade edilmesini önler.
  3. Süresi dolan havale siparişini iptal eder, stok serbest kalır.
  4. Geç, fazla, yanlış tutarlı ve referanssız havaleleri izleme listesine yazar.
- **İzleme listesi:** `GET /admin/odeme-izleme?durum=acik`. İnsan kararı bekleyen olaylar burada görünür.
- **Trendyol benzetimi:** `POST /admin/trendyol-sim` (`src/lib/trendyol-sim.ts`). Sahte Trendyol satışı stoğu düşürür; aynı sipariş iki kez gelirse bir kez düşer. Sitede ayrılmış son çift aşılırsa izlemeye düşer. Canlı Trendyol bağlantısı yoktur.
- **Yeniden başlatma denemesi:** `node scripts/yeniden-baslatma.mjs`. Bellek içi kuyrukta bildirim kayboldu (sonuç `bekliyor`, sonradan mutabakat kurtarır). `REDIS_URL` ile sipariş yeniden başlatmadan sonra kendiliğinden oluştu (`onaylandi`).

### Son çift: son stok kontrolü ve süreli ayırma (S4)

- **Son stok kontrolü (bu PR'da):** Ödeme sayfasına geçmeden `POST /store/carts/:id/kontrol` çağrılır, sorun varsa müşteri ödemeye gönderilmez. Pencere yine kapanmaz: iki müşteri aynı anda ödeme ekranındaysa biri ödedikten sonra diğerinin parası çekilebilir. Bu durumda sipariş oluşmaz ve mutabakat iade eder. Ek veri modeli gerektirmez.
- **Süreli ayırma (yapılmadı, öneri):** Ödeme oturumu açılınca stok örneğin 15 dakika ayrılır, süre dolunca kaldırılır. Pencere kapanır, ama terk edilen sepetler stoğu geçici kilitler. 20 ürünlük stokta son çiftlerin sık kilitlenmesi satışı yavaşlatabilir. Ayrıca bir ayırma tablosu ve temizleme işi gerekir.
- **Önerim:** İlk sürümde son stok kontrolü ve iade yeterli. Müşteriye kesin ayırma veya ödeme süresi vaat edilmez. Süreli ayırma, gerçek satışta çakışma görülürse eklenir.

## Testler

`integration-tests/http/`:

- `katalog.spec.ts` (5 test): yayın anahtarı zorunlu, 9 kart ve alanları, tükenmiş ve son çift, filtreler, kart adresi ve diğer renkler, standart API ile tutarlılık.
- `fotografsiz.spec.ts` (1 test): fotoğrafsız ürün katalogda görünür.
- `odeme.spec.ts` (15 test):
  - kart bildirimiyle sipariş ve tek tahsilat,
  - 3 bildirim + tarayıcı dönüşü,
  - ödenmemiş sepet tamamlanamaz,
  - son çift yarışında tek iade (eşzamanlı mutabakat dahil, S3),
  - geç ödeme iadesi (S4),
  - kayıp bildirim kurtarma (S6),
  - yanlış tutar, sahte imza,
  - havale: bekleyen, doğru, fazla, eksik, süresi dolan, geç ve eşleşmeyen transfer,
  - Trendyol stok olayları.
- `sepet.spec.ts` (9 test):
  - çok satır ve adet birleştirme,
  - kargo sepet başına,
  - KDV dahil toplam,
  - istemci fiyatı reddi,
  - stok hataları,
  - satır kontrolü (stok azaldı / tükendi / fiyat değişti / fiyat yok / stok ve fiyat birlikte, boş ve tamamlanmış sepet),
  - "Hemen al" asıl sepeti bozmaz,
  - son çifte eşzamanlı iki sipariş.
