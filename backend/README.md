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

Vitrin her istekte `x-publishable-api-key: <.yerel.json içindeki publishable_key>` başlığını gönderir. CORS `http://localhost:3000` için açık.

## Test kataloğu

`src/lib/katalog-verisi.ts`: 6 model, renk × numara (36–44) varyantları, seçkiler `gunluk` / `ofis` / `davet`. Ad, fiyat, stok ve vergi oranı örnektir.

- Fotoğraf yok: `gorsel` ve `thumbnail` `null` döner.
- Tükenmiş numara: `KDS-BYZ-36` (stok 0).
- Son çift: `KDS-SYH-40` (stok 1).
- Diğer tüm numaralar 3'er adet.
- Kargo sabit 49 TL, sepet başına bir kez.
- Fiyatlar KDV dahil (örnek oran %10).

## Vitrin için uçlar

Tutarlar TL cinsinden sayıdır (1299 = 1.299,00 TL), kuruş değildir. `tax_total` küsuratlı gelebilir; gösterirken yuvarlayın.

| Uç | Ne için |
|---|---|
| `GET /store/katalog` | Liste ve filtre. Parametreler: `numara`, `renk` (slug), `secki`, `kalip` (`dar`/`normal`/`genis`), `stokta=1`, `handle`. Her ürün için numara → stok tablosu, `son_cift`, fiyat aralığı, seçkiler, topuk/kalıp/malzeme ve vitrin filtre listesi. |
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

- `katalog.spec.ts` (5 test): yayın anahtarı zorunlu, fotoğrafsız ürün, tükenmiş ve son çift, filtreler, handle, standart API ile tutarlılık.
- `sepet.spec.ts` (6 test):
  - çok satır ve adet birleştirme,
  - kargo sepet başına,
  - KDV dahil toplam,
  - istemci fiyatı reddi,
  - stok hataları,
  - satır kontrolü (stok azaldı / tükendi / fiyat değişti),
  - "Hemen al" asıl sepeti bozmaz,
  - son çifte eşzamanlı iki sipariş.
