import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kampanyaListesi, kampanyaOlustur, type KampanyaGirdisi } from "../../../../lib/kampanya"

// GET /admin/panel/kampanyalar — tüm kampanyalar (planlandı / yayında / bitti).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ kampanyalar: await kampanyaListesi(req.scope) })
}

// POST /admin/panel/kampanyalar
// { ad, adres?, aciklama?, baslangic, bitis, indirim_turu: "yuzde"|"tl", indirim_degeri,
//   urunler: [{ product_id, elle_fiyat? }], serit?, geri_sayim?, rozet? }
export async function POST(req: MedusaRequest<KampanyaGirdisi>, res: MedusaResponse) {
  res.json({ kampanya: await kampanyaOlustur(req.scope, req.body ?? {}) })
}
