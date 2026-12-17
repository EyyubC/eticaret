import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { fotograflariKaydet } from "../../../../lib/urun-ekle"

// POST /admin/panel/fotograflar  { dosyalar: [{ veri: "data:image/webp;base64,..." }] } → { gorseller: [url] }
// Panel fotoğrafları telefonda küçültüp WEBP olarak gönderir. Ürüne bağlamak için ürün kaydında `gorseller` sırasıyla verilir.
export async function POST(req: MedusaRequest<{ dosyalar: unknown }>, res: MedusaResponse) {
  res.status(201).json({ gorseller: await fotograflariKaydet(req.scope, req.body?.dosyalar) })
}
