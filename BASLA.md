# Mağazayı kendi bilgisayarında açmak (Windows)

Her şey yalnız senin bilgisayarında çalışır. Ödemeler deneme bankasındadır; gerçek para çekilmez, kart bilgisi istenmez.

## Bir kez yapılacaklar

1. **Node.js** kur: https://nodejs.org → "LTS" yazan yeşil düğme → kurulumda hep "Next".
2. **PostgreSQL** kur: https://www.postgresql.org/download/windows/ → "Download the installer" → 16 veya 17 sürümü.
   - Kurulumda bir **şifre** sorar. Kolay hatırlayacağın bir şifre yaz ve not et.
   - Port 5432 kalsın. Sondaki "Stack Builder" penceresini kapatabilirsin.
   - **Türkçe Windows uyarısı:** Kurulum "Locale" sorduğunda **C** seç. "Default locale" ile kurulum hata vermeden bitip veritabanı servisini oluşturmayabilir; o zaman Kurulum.cmd "PostgreSQL'e bağlanılamadı" der. Çözüm: PostgreSQL'i kaldırıp Locale=C ile yeniden kurmak.
3. Proje klasörünü GitHub'dan indir: depo sayfasında yeşil **Code** → **Download ZIP**, sonra ZIP'e sağ tık → **Tümünü ayıkla**. (GitHub Desktop kullanıyorsan "Fetch/Pull" yeterli.)
4. Klasördeki **Kurulum.cmd** dosyasına çift tıkla. PostgreSQL şifreni sorunca yaz, Enter'a bas. 5–10 dakika sürebilir. "Kurulum tamam" yazınca pencereyi kapat.

## Her seferinde

1. **Magaza.cmd** dosyasına çift tıkla. Üç küçük pencere açılır; **kapatma**.
2. Yaklaşık 30 saniye sonra tarayıcıda http://127.0.0.1:3000 açılır. Gelmezse biraz bekleyip sayfayı yenile.
3. İşin bitince açılan üç pencereyi kapat.

## Deneme siparişi

1. Bir ürün aç, numara seç, **Sepete ekle**. İstersen bir ürün daha ekle.
2. Sepette **Üye olmadan devam et** → **Kredi / Banka kartı** → **Kartla öde**.
3. **Ödeme sayfasını aç** → yeni sekmede **Ödemeyi onayla**. Sekmeyi kapat; mağazada birkaç saniye içinde "Teşekkürler, sipariş no …" yazar.
4. Bir üründe **Hemen al** dersen yalnız o ürün için ödeme açılır. Sepetindeki diğer ürünler yerinde kalır.

Ödeme yalnız kartla. Havale / EFT kaldırıldı.

Stoklar gerçekten düşer (her numarada 1000 adet var). Baştan başlamak için Claude'a "deneme verisini sıfırla" demen yeterli.

## Mağaza paneli

Mağaza açıkken tarayıcıda **http://127.0.0.1:3000/panel** adresini aç.

1. İlk açılışta e-posta ve şifre belirlersin. Şifreyi bir yere not et. Sonraki girişlerde bunları kullanırsın.
2. **Özet:** yeni siparişler, kargoya verilecekler, kargodakiler, bugünkü / haftalık / aylık satış ve cevap bekleyen sorular.
3. **Siparişler:** Yeni → **Siparişi onayla** → hazırlanınca siparişi aç, DHL'in verdiği takip numarasını yaz → **Kargoya verildi olarak işaretle** → teslim olunca **Teslim edildi**. Gerekirse **Siparişi iptal et** (ödeme iade edilir).
4. **Ürünler:** fiyatı değiştir, numaraya dokunarak aç / kapat, ürünü yayından kaldır.
5. **Sorular:** müşterilerin ürün sayfasından sorduğu soruları cevapla. Cevap ürün sayfasında görünür.

Müşteri, sitenin altındaki **Sipariş takibi** bağlantısından sipariş no ve e-postasıyla siparişini ve DHL takip bağlantısını görür.

Şimdilik panel yalnız bu bilgisayarda açılır. Telefondan kullanmak için site internete açılınca aynı adres telefondan da çalışacak.

## Güncelleme (yeni sürüm gelince)

1. Mağaza açıksa önce Magaza.cmd'nin açtığı üç pencereyi kapat.
2. **Guncelle.cmd** dosyasına çift tıkla.
   - İlk seferde "Git" adlı güncelleme aracını kendisi kurar (Windows izin sorabilir, **Evet** de).
   - İlk seferde tarayıcıda GitHub girişi açılabilir: hesabınla giriş yap ve izin ver. Sonra bir daha sormaz.
3. "Güncelleme tamam" yazınca **Magaza.cmd** ile mağazayı yeniden aç.

Ayarların, PostgreSQL şifren ve deneme siparişlerin korunur. Yalnız depodaki dosyalar yenilenir; paketler sadece değiştiyse yeniden indirilir.

Windows "Bilgisayarınız korundu" (SmartScreen) uyarısı gösterirse: **Ek bilgi** → **Yine de çalıştır**. Bu uyarı yalnız internetten indirilen dosyalarda çıkar; Guncelle.cmd ile gelen yeni dosyalarda çıkmaz.
