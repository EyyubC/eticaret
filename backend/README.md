# eticaret backend (yerel)

Medusa 2.24 + PostgreSQL. Bu aşama yalnızca yerel geliştirme ve test verisi içindir (D-005, T-CL-003). Gerçek ödeme, canlı stok, dış bağlantı ve yayın yok.

## Çalıştırma

Gerekenler: Node 20+, yerelde PostgreSQL 16 (`postgres` kullanıcısı, `localhost:5432`).

```bash
cd backend
cp .env.template .env
npm install
createdb -h localhost -U postgres eticaret_backend
npx medusa db:migrate
npm run seed                 # katalog + .yerel.json (yayın anahtarı, bölge)
bash scripts/baslat.sh       # Store API: http://localhost:9000
node scripts/ornekler.mjs    # isteğe bağlı: ornekler/api-yanitlari.json üretir
npm test                     # entegrasyon testleri (her dosya kendi geçici veritabanını kurar)
```

Vitrin her istekte `x-publishable-api-key: <.yerel.json içindeki publishable_key>` başlığını gönderir. CORS `http://localhost:3000` ve `http://127.0.0.1:3000` için açık.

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
| `POST /store/carts/:id/kontrol` | Satır bazlı denetim: `ok`, `stok_yetersiz` (`mevcut` ile), `tukendi`, `fiyat_degisti` (`guncel_fiyat` ile). Sepeti değiştirmez. |
| `GET /store/shipping-options?cart_id=…`, `POST /store/carts/:id/shipping-methods` | Kargo seçimi. |
| `POST /store/payment-collections`, `…/payment-sessions`, `POST /store/carts/:id/complete` | Ödeme ve sipariş. Bu PR'da yalnız Medusa'nın test sağlayıcısı `pp_system_default` var. Kart ve havale benzetimi sonraki PR'da. |

**"Hemen al":** Ayrı bir sepet açılır ve o sepet tamamlanır. Asıl sepetin id'si vitrinde ayrı saklanır; testte asıl sepetin satırları ve toplamı değişmeden kalıyor.

Örnek yanıtlar: [ornekler/api-yanitlari.json](ornekler/api-yanitlari.json).

## Testler

`integration-tests/http/`:

- `katalog.spec.ts` (5 test): yayın anahtarı zorunlu, 9 kart ve alanları, tükenmiş ve son çift, filtreler, kart adresi ve diğer renkler, standart API ile tutarlılık.
- `fotografsiz.spec.ts` (1 test): fotoğrafsız ürün katalogda görünür.
- `sepet.spec.ts` (6 test):
  - çok satır ve adet birleştirme,
  - kargo sepet başına,
  - KDV dahil toplam,
  - istemci fiyatı reddi,
  - stok hataları,
  - satır kontrolü (stok azaldı / tükendi / fiyat değişti),
  - "Hemen al" asıl sepeti bozmaz,
  - son çifte eşzamanlı iki sipariş.
