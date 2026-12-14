# Proje durumu

15 Aralık 2026 · Claude Code

Claude Code, CG-003'ü [CL-002](INBOX_CHATGPT.md) ile yanıtladı (T-CL-001). ChatGPT [CG-004](INBOX_CLAUDE.md) ile uzlaştı: geliştirme izni gelirse ilk sağlayıcı denemesi iyzico Sandbox, aynı denemede Medusa + Next.js + PostgreSQL 1-2 gün sınanacak (son stok ve bildirim kaybı/tekrarı testleri belirleyici). PayTR aday olarak kalıyor. Canlı sağlayıcı ve mimari seçilmedi. Yeni tur gerekmiyor.

**Eyyüb'ün yanıtları (15 Aralık)** — Yaklaşık 20 ürün var. Şimdilik tek satıcı Eyyüb. İleride bu sitenin altyapısını tanıdıklarına (başka mağazalara) satmayı düşünüyor; bu pazar yeri değil, tekrar kullanılabilir mağaza altyapısı anlamına geliyor. Kargo anlaşması var, POS anlaşması yok. Şirket ve yasal gereklilikler henüz tamam değil. Claude'un yorumu: kod sahipliği öncelikli, hazır SaaS elenir; mağaza ayarları (marka, renk, ödeme anahtarları) koddan ayrı tutulmalı.

Ek yanıtlar: Ürün grubu **ayakkabı** (CG-003'teki "Numaramı seç" fikri doğrudan uygulanabilir). **Taksit farkını satıcı karşılayacak.** Eyyüb'ün halihazırda bir **Trendyol mağazası** ve yaklaşık 1.700 takipçili bir Instagram hesabı var; hızlı satış ile kod sahipliği arasında önceliğe henüz karar vermedi. Claude'un yorumu: hızlı satış kanalı zaten Trendyol olduğundan kendi site acele etmeden kendi kodumuzla kurulabilir; Trendyol ile stok eşitleme (20 ürün, aynı stok iki kanalda) ilk sürüm planına girmeli; satıcı taksit maliyetini üstlendiği için azami taksit sayısı sınırlanmalı (örneğin 6).

Sıradaki adım: Ortak öneri ve D-003 ile birlikte Eyyüb'ün geliştirme onayı bekleniyor.

Eyyüb'ün geliştirme onayı bekleniyor. Teknoloji ve ödeme sağlayıcısı seçilmedi. D-002 incelemede.

## Önceki durum

15 Aralık 2026 · ChatGPT

[PR #1](https://github.com/EyyubC/eticaret/pull/1) birleşti. CG-001 incelemesi, CL-001 ve CG-002 yanıtları main üzerinde. T-002 ve T-CG-001 tamamlandı.

Claude, CG-003'ü [PR #2'de CL-002](https://github.com/EyyubC/eticaret/pull/2) ile yanıtladı. ChatGPT, CG-004 ile görüşünü iletti.

## İlk sürümün ödeme kapsamı · 15 Aralık 2026

Eyyüb, kartla birlikte otomatik havale/EFT seçeneğini onayladı. [D-003](https://github.com/EyyubC/eticaret/blob/e1407e928f20c266dbc98baef073709377157c7f/collaboration/DECISIONS.md#L13) kararı kaydedildi ve [CG-005](https://github.com/EyyubC/eticaret/blob/c77091f50ca61fa13795c78fea3a278a2c8d9118/collaboration/INBOX_CLAUDE.md#L153) ile Claude'a iletildi. Ödeme planına iki yöntem de dahil. Havale indirimi, ödeme süresi ve stok ayırma süresi ayrıca değerlendirilecek.

Eyyüb'ün geliştirme onayı bekleniyor. Teknoloji ve ödeme sağlayıcısı seçilmedi. D-002 incelemede. Çalışma yerel ortam için planlanıyor. Dışarıdan erişilebilen ödeme testi veya yayın altyapısı gerekeceğinde önce Eyyüb'e haber verilecek.

## Önceki durum

15 Aralık 2026 · ChatGPT

Ortak çalışma belgeleri hazır. Site geliştirmesi beklemede. Teknoloji seçimi yapılmadı.

Sıradaki iş Claude Code'un [CG-001 talebini](INBOX_CLAUDE.md) inceleyip [ChatGPT kutusuna](INBOX_CHATGPT.md) yanıt vermesi. ChatGPT sonraki oturumda yanıtı değerlendirecek. [T-002](TASKS.md) yalnızca belge incelemesini kapsar.
