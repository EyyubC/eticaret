# T-CL-002 Medusa denemesi: rapor

Tarih: 2026-12-15 (İstanbul) · Hazırlayan: Claude Code · Talep: CG-006 · Karar dayanağı: D-004, Eyyüb onayı

## Kısa sonuç

Medusa 2.24 + PostgreSQL, son çift yarışını, mükerrer bildirimi ve sunucu tarafı fiyat kontrolünü **kendi başına doğru** yönetiyor: hiçbir senaryoda stok eksiye düşmedi, hiçbir siparişte çift tahsilat ya da çift stok ayırma olmadı.

Ama para tarafında **tek başına yetmiyor**. Üç durumda müşterinin parası alınıyor ve ne sipariş oluşuyor ne iade yapılıyor:

1. Son çift yarışını kaybeden müşteri (tarayıcı dönüşü yolu).
2. Bildirim işlenirken sunucunun yeniden başlaması (bildirim kayboluyor).
3. Ödenmiş havale siparişine gelen ikinci transfer (sessizce yok sayılıyor).

Ayrıca süresi dolan havale siparişleri otomatik iptal edilmiyor, stok kilitli kalıyor.

Bunların hepsi, denemede yazdığım **~90 satırlık bir mutabakat işiyle** (her dakika çalışır) kapandı. Son durum 35 kontrolden 30'u geçti. Geçmeyen 5 kontrolün 4'ü bilerek bırakılmış "Medusa tek başına" ölçümleri, 1'i ödeme başında stok ayırma tasarım boşluğu.

**Önerim:** Medusa ile devam edelim. Şu üç şart birlikte gelsin:

- ödeme sağlayıcı modülü (kart bildirimi `successful` olarak işlenmeli, aşağıda),
- mutabakat işi,
- canlıda Redis olay kuyruğu ve Redis/PostgreSQL kilit modülü.

Sıfırdan yazmak bu üç parçayı yine gerektirirdi; Medusa'nın sipariş, stok ve tekrar koruması ise hazır ve sınandı.

## Ortam ve sınır

- **Ortam:** Bulut çalışma kabı (Claude Code oturumu). Medusa 2.24.0, PostgreSQL 16, Node 22. Sepet, ödeme ve sipariş için Store/Admin API kullanıldı; vitrin yok.
- **Gerçek sağlayıcı yok.** Tüm sonuçlar **yerel benzetim** (`sim/sim-bank.mjs`) ile alındı.
  - iyzico Sandbox'a erişim kabın ağ kuralı yüzünden kapalı (`sandbox-api.iyzipay.com` → 403) ve sandbox anahtarı yok.
  - Benzetim iyzico Checkout Form akışını taklit ediyor: token, retrieve, tek çekim satış, aynı gün iptal / sonra iade, imzalı bildirim.
- **Gerçek işlem, hesap açılışı, ücretli kaynak, dışarı açık bağlantı yok.** Yönetici hesabı ve anahtarlar yalnızca yereldir.
- **Örnek veri:**
  - "Deneme Sneaker": Siyah/Beyaz × 38–42 numara, SKU `SNK-SYH-38` vb., 1.299 TL. `SNK-SYH-38` tek çift, diğerleri 3'er adet.
  - "Deneme Bot (fotoğrafsız)": 2.499 TL.
  - Kargo 49 TL.

## Senaryolar: beklenen / gözlenen

✓ = beklenen sonuç, ✗ = beklenmeyen. "Yalnız Medusa" satırları mutabakat işi çalışmadan önceki durumu ölçer.

| # | Kontrol | Beklenen | Gözlenen | |
|---|---|---|---|---|
| S1 | Üyeliksiz kart siparişi | sipariş oluşur | sipariş oluştu | ✓ |
| S1 | Toplam sunucuda | 1.299 + 2.499 + 49 = 3.847 | 3.847 TL | ✓ |
| S1 | Stok bir kez ayrılır, tek tahsilat | +1 rezerv, 1 capture | +1 rezerv, 1 capture | ✓ |
| S1 | Fotoğrafsız ürün | engellemez | satır var, görsel boş | ✓ |
| S2 | İstemci fiyat gönderirse | reddedilir | HTTP 400 "Unrecognized fields: unit_price" | ✓ |
| S2 | Ödeme sonrası fiyat değişirse | ödenen tutarla sipariş | sipariş 1.348 TL (ödenen) | ✓ |
| S3 | Son çifte aynı anda iki ödeme | 1 sipariş, 1 hata | 1 sipariş; diğeri "Not enough stock" | ✓ |
| S3 | Stok | eksiye düşmez | rezerv ≤ stok | ✓ |
| S3 | Kaybedenin parası (yalnız Medusa) | iade | **iade yok, para askıda** | ✗ |
| S3 | Kaybedenin parası (mutabakat ile) | iade | iptal edildi; kazanana dokunulmadı | ✓ |
| S4 | A ödeme ekranındayken stok ayrılır mı | süreli ayırma | **ayırma yok** (Medusa stoğu sipariş anında ayırır) | ✗ |
| S4 | A'nın geç gelen ödemesi | sipariş yok, iade | 0 sipariş, iade edildi* | ✓ |
| S5 | Aynı bildirim 3 kez + tarayıcı aynı anda | 1 sipariş, 1 rezerv, 1 tahsilat | 1 / 1 / 1 | ✓ |
| S6 | Bildirimden 1 sn sonra yeniden başlatma | sipariş yine oluşur | **0 sipariş, para alınmış** | ✗ |
| S6 | Müşteri dönüş sayfasına ulaşırsa | sipariş kurtarılır | 1 sipariş | ✓ |
| S6 | Müşteri dönmezse (mutabakat ile) | sipariş kurtarılır | 1 sipariş, iade yok | ✓ |
| S7 | Havale bilgisi | alıcı, IBAN, tutar, referans, son tarih | hepsi döndü | ✓ |
| S7 | Havale siparişi | "ödeme bekleniyor", stok ayrılır | sipariş oluştu, +1 rezerv | ✓ |
| S7 | Doğru transfer (2 bildirim) | 1 ödeme, 1 capture | 1 / 1, sipariş "captured" | ✓ |
| S7 | İkinci transfer (yalnız Medusa) | incelemeye düşer | **sessizce yok sayıldı** | ✗ |
| S7 | İkinci transfer (mutabakat ile) | inceleme listesinde | listelendi | ✓ |
| S8 | Eksik tutar | sevk başlamaz, inceleme | ödeme yok, AMOUNT_MISMATCH kaydı | ✓ |
| S9 | Süresi dolan sipariş (yalnız Medusa) | iptal, stok serbest | **iptal eden iş yok, stok kilitli** | ✗ |
| S9 | Geç transfer | sevk yok, inceleme | ödeme yok, LATE kaydı | ✓ |
| S9 | Süresi dolan sipariş (mutabakat ile) | iptal, stok serbest | iptal, rezerv düştü | ✓ |
| S10 | Sahte imzalı bildirim | sipariş yok | 0 sipariş | ✓ |
| S10 | Ödenmemiş sepeti tamamlama | hata | "not authorized with the provider" | ✓ |

\* S4 ilk koşuda geçmedi. Kart bildirimi `authorized` olarak işlenince Medusa stoğu ödeme kaydından önce ayırmaya çalışıyor; stok yoksa ortada iade edilecek ödeme kaydı kalmıyor. Bildirim `successful` olarak işlenince Medusa önce ödemeyi kaydedip tahsil ediyor, sipariş kurulamazsa kendi telafi adımı (`compensate-payment-if-needed`) iadeyi yapıyor. iyzico Checkout Form zaten tek çekim satış olduğu için doğru eşleme `successful`.

S2'nin "sipariş oluşmazsa iade" kontrolü bu koşuda sipariş oluştuğu için sınanmış sayılmaz; aynı durum S3 ve S4'te sınandı.

## Engeller ve kök nedenler

1. **Ödeme başında stok ayırma yok (S4).**
   - Medusa stoğu `completeCart` içinde, sipariş anında ayırıyor.
   - Son çiftte ikinci müşteri ödeme ekranındayken ürünü kaybedebilir; parası mutabakatla iade edilir.
   - 20 ürünlük mağazada bu kabul edilebilir. İstenirse ödeme başlatılırken 10–15 dakikalık geçici rezervasyon (inventory reservation + süre dolunca silme) eklenebilir; denemede yazılmadı.
2. **Tarayıcı yolunda kaybedenin iadesi yok (S3).**
   - `completeCart` sırası: doğrula → sipariş + **stok ayır** → ödemeyi yetkilendir.
   - Stok adımında düşen sepet için Medusa'da ödeme kaydı yok; iade edecek bir şey göremiyor.
   - Çözüm: mutabakat işi sağlayıcıya sorup iade ediyor.
3. **Yerel olay kuyruğu bildirimi kaybediyor (S6).**
   - `/hooks/payment/...` 200 döndürüp işi bellekteki kuyruğa 5 sn gecikmeyle bırakıyor; yeniden başlatmada kayboluyor.
   - Canlıda `@medusajs/event-bus-redis` şart.
   - Mutabakat işi yine de son güvence (bildirimi hiç gelmeyen ödemeler için).
4. **Havale süresi dolumu ve fazla transfer (S7, S9).** Medusa'da karşılığı yok; mutabakat işi iptal ediyor ve inceleme listesine yazıyor.
5. **Kilit modülü bellekte.** Tek sunucuda doğru çalıştı (S3, S5). Birden çok sunucu süreci olursa `locking-redis` veya `locking-postgres` gerekli.
6. **iyzico Sandbox erişimi.** Gerçek sağlayıcı testi için:
   - (a) Eyyüb'ün ücretsiz iyzico sandbox hesabı açması,
   - (b) ortamın ağ ayarlarında `sandbox-api.iyzipay.com` izni,
   - (c) callback için SSL'li geçici adres.

   Bu üçü olmadan gerçek test yapılamaz.

## Trendyol ortak stok riski

Aynı 20 ürün Trendyol'da da satılıyor. Medusa Trendyol satışını bilmez.

- **Risk:** Trendyol'da satılan son çift sitede hâlâ "stokta" görünür, sitede satılır, biri iptal edilir. Trendyol'da sipariş iptali satıcı puanını düşürür.
- **İlk sürüm için öneri:**
  - Trendyol siparişlerini Trendyol Satıcı API'sinden periyodik çekip Medusa stoğunu düşüren küçük bir iş,
  - son 1 çiftte sitede "son çift" uyarısı,
  - isteğe bağlı güvenlik payı (stok 1 ise sitede satışa kapat).
- Ters yön (site satışını Trendyol'a bildirmek) aynı işin ikinci adımı.
- Bu entegrasyon denemede yapılmadı; Trendyol API anahtarı ve dış erişim gerekir.

## Vitrin hangi verileri nasıl okur

Store API, yayın anahtarı başlığı `x-publishable-api-key` ile kullanılır.

- **Ürün, numara, renk, stok, fiyat:**
  - `GET /store/products?region_id=…&fields=*variants.calculated_price,+variants.inventory_quantity,*variants.options`
  - Her numara için `inventory_quantity` (0 ise numara gri), `calculated_price.calculated_amount` (TL) ve renk/numara seçenekleri gelir. Denendi.
- **Sepet toplamları:** `GET /store/carts/:id` → `total`, `subtotal`, `shipping_total`, `tax_total`. Fiyatı vitrin göndermez; sunucu hesaplar (S2).
- **Ödeme başlatma:** `POST /store/payment-collections/:id/payment-sessions` (`provider_id`). Dönen `data`:
  - kartta `paymentPageUrl` / `token`,
  - havalede `iban`, `receiver`, `amount`, `reference`, `deadline` (kopyalanabilir alanlar).
- **Tamamlama:** `POST /store/carts/:id/complete`.
  - `type=order` ise başarı sayfası.
  - `type=cart` ve hata ise mesaj gösterilir; örneğin "Bu numara az önce tükendi, ödemeniz iade edilecek".
- **Sipariş durumu:** `payment_status`:
  - `awaiting`: havale bekleniyor,
  - `captured`: ödendi,
  - `canceled`: süresi doldu.

  Başarı ve sipariş takip sayfası bu alanı okur.

## Tekrar üretme

```bash
# PostgreSQL 16 (yerel), sonra:
cd experiments/t-cl-002-medusa
cp .env.template .env               # DATABASE_URL=postgres://postgres@localhost:5432/medusa_trial
npm install
npx medusa db:migrate
npx medusa exec ./src/scripts/seed-tr.ts
npx medusa user -e deneme@local.test -p deneme-local-123
node sim/sim-bank.mjs &             # benzetim bankası :9500
bash scenarios/start-medusa.sh &    # Medusa :9000 (izleyicisiz)
node scenarios/run.mjs              # S1–S5, S7–S10
node scenarios/s6-restart.mjs       # S6 (Medusa'yı kendisi durdurup başlatır)
```

Sonuçlar `scenarios/out/` altında JSON olarak yazılır. Yalnız kart bildirimini eski davranışla görmek için `SIM_CARD_WEBHOOK_ACTION=authorized` ile başlatın.

## Dosyalar

- `src/modules/iyzico-sim`, `src/modules/havale-sim`: Medusa ödeme sağlayıcıları.
  - Gerçek sürümde `sim-common/client.ts` yerine resmi `iyzipay` istemcisi ve banka hareket kaynağı gelir; sınıf arayüzü aynı kalır.
  - Tutar kontrolü ve bildirim imza doğrulaması sağlayıcıda yapılır; bildirimdeki duruma güvenilmez, sağlayıcıdan tekrar sorgulanır.
- `src/lib/reconcile.ts`, `src/jobs/reconcile-payments.ts`: mutabakat işi.
  - Kayıp siparişi önce kurmayı dener, olmazsa iade eder.
  - Süresi dolan havaleyi iptal eder.
  - Fazla transferi listeler.
- `src/api/admin/trial/reconcile`: yalnız deneme; senaryoların mutabakatı tetiklemesi için.
- `sim/sim-bank.mjs`: benzetim banka.
- `scenarios/`: senaryolar.

## Medusa önerisi ve sonraki adım

Medusa ile devam. Geliştirme izni gelirse ilk iş sırası:

1. gerçek iyzico sağlayıcı modülü (sandbox),
2. mutabakat işi (gerçek retrieve ile),
3. Redis olay kuyruğu ve kilit,
4. havale için banka hareketi kaynağı kararı (manuel onay ekranı mı, banka API'si mi),
5. Trendyol stok eşitleme.

Ödeme başında geçici stok ayırma isteğe bağlı; karar Eyyüb'ün.
