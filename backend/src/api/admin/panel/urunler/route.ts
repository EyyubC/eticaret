import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { urunleriGetir } from "../../../../lib/panel-urun"
import { urunOlustur, type YeniUrun } from "../../../../lib/urun-ekle"

// GET /admin/panel/urunler — fiyat, durum (satışta / yayında değil / arşiv), numaralar, fotoğraflar ve bilgilerle tüm ürünler.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ urunler: await urunleriGetir(req.scope) })
}

// POST /admin/panel/urunler — yeni ürün (T-CL-014).
// { ad, renk, fiyat, kategori, topuk_tipi, seckiler?, aciklama?, topuk_cm?, kalip?, malzeme?, model?, gorseller?, numaralar?, yayinda? }
// Her açık numaranın stoğu 1000; kapalı numara 0 stokla ve "kapali" işaretiyle oluşur (panelden açılabilir).
export async function POST(req: MedusaRequest<YeniUrun>, res: MedusaResponse) {
  const id = await urunOlustur(req.scope, req.body ?? ({} as YeniUrun))
  const [urun] = await urunleriGetir(req.scope, { id })
  res.status(201).json({ urun })
}
