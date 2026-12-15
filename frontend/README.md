# Walk Women · Yerel vitrin

Bu sürüm Next.js ile çalışır. Uygulama yerel örnek veriler kullanır. Sipariş oluşturmaz, ödeme almaz ve canlı stoklara bağlanmaz.

## Çalıştırma

Node.js 22.18 veya daha yeni bir sürüm ve npm gerekir. `frontend/` klasöründe Windows PowerShell ile çalıştırın.

```powershell
npm.cmd ci
npm.cmd run dev
```

[Mağazayı aç](http://127.0.0.1:3000) veya doğrudan [çantalı takımı incele](http://127.0.0.1:3000/urun/antrasit-takim). Önceden kurulu Windows çalışma kopyasında `Vitrin.cmd` de aynı geliştirme sunucusunu başlatır. Önce açık sunucuyu Ctrl+C ile durdurun. macOS ve Linux'ta `npm.cmd` yerine `npm` kullanın.

## İlk kontrol

1. 35 numarayı seçin, Ofis'e ve ardından Çantalı takımlar'a geçin. Numara seçimi korunur. Tükenmiş numaralar ürün sayfasında seçilemez.
2. 36 ve 37 numara krem kalp tokalı modeli ayrı ayrı sepete ekleyin. Aynı numarayı tekrar eklediğinizde adedi kontrol edin. Sepete bir çantalı takım daha ekleyin. Çanta ve ayakkabı tek fiyata tek satırdır. Kargo sepet başına bir kez eklenir.
3. Bir başka üründen Hemen al'ı deneyin. Yalnız seçilen çift için kart veya havale bekleme ekranına ilerleyin. Kapatınca önceki sepet korunur. Teslimat adresi sabittir. Kart bilgisi, adres veya telefon istenmez.
4. Telefon genişliğinde fotoğrafları kaydırın veya küçük görsellere dokunun. Masaüstünde resim kontrollerine odaklanıp ok tuşlarını deneyin.

## Veri ve kapsam

- `lib/catalog.ts` dokuz ürün kartını tanımlar. Altı ayakkabı kartının her biri dört, üç takım kartının her biri yedi fotoğraf içerir. Orijinaller `public/urunler/<handle>/` altında. Renkler ayrı kalıcı adreslerle aynı aileden birbirine bağlanır.
- Marka, model ve renk adları, seçkiler, 35–41 numaralar, stok, fiyat, 49 TL kargo ve teslimat örnektir. Ürünlerde topuk yüksekliği, malzeme veya kalıp ölçüsü varsayılmadı.
- `lib/shop.ts` içindeki fiyatlar ve toplamlar tam sayı kuruştur. API bağlandığında TL cinsinden gelen tutarlar tek noktada kuruşa çevrilmeli. Fiyat, vergi, kargo, stok ve toplam sunucuda tekrar doğrulanmalı.
- Tarayıcıda yalnızca favori ürün adresleri, varyant kimlikleri ve adetler tutulur. Yerel kayıt anahtarı `walk-women:preview:v1`. Yerel testte stok ayrılmaz. Medusa, Trendyol veya ödeme sağlayıcısı bağlantısı yoktur.
- Bu sürüm geliştirme ve ekip incelemesi içindir. Çalışan sunucu yalnızca bu bilgisayarın 127.0.0.1 adresini dinler.

## Otomatik kontroller

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run start
```

Testler dosyaların benzersizliğini, filtreleri, tükenen numaraları, aynı ve farklı varyantları, kargo toplamını, kayıtlı sepet doğrulamasını ve Hemen al ayrımını kontrol eder.
