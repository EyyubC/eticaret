import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { vitrinKampanyasi, yayindakiKampanyalar } from "../../../lib/kampanya"

// GET /store/kampanyalar — şu an yayında olan kampanyalar (ana sayfa şeridi ve menü için).
// Ürün fiyatları /store/katalog'dan gelir: `fiyat` kampanyalı, `indirimsiz_fiyat` üstü çizili normal fiyattır.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const liste = await yayindakiKampanyalar(req.scope)
  res.json({ kampanyalar: liste.map((k: any) => ({ ...vitrinKampanyasi(k), urun_sayisi: (k.urunler ?? []).length })) })
}
