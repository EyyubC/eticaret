import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { katalogUrunleri } from "../../../lib/katalog-oku"
import { ara, oneriler } from "../../../lib/arama"

// GET /store/arama?q=gümüş takım 38
// Ürün adı, renk, topuk tipi, kategori ve seçkide arar; Türkçe karakter duyarsız ("gumus" = "gümüş").
// Sorgudaki numara (ör. 38) o numarası stokta olan ürünleri süzer.
// Yanıt: { q, sayi, urunler, oneriler }
//   urunler : /store/katalog ile aynı ürün kartları, en uygun olan önce
//   oneriler: arama kutusunda yazarken gösterilebilecek kısa öneriler (ör. "Gümüş", "Gümüş Çantalı Takım")
// GET /store/arama?q=gu&yalniz_oneri=1 yalnız öneri listesini döner (yazarken hızlı).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = String((req.query as any).q ?? "").replace(/\s+/g, " ").trim()
  if (q.length > 100) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Arama en fazla 100 karakter olabilir")
  const kanal: string | undefined = (req as any).publishable_key_context?.sales_channel_ids?.[0]
  if (!kanal) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Yayın anahtarı bir satış kanalına bağlı değil")

  const { urunler } = await katalogUrunleri(req.scope.resolve(ContainerRegistrationKeys.QUERY), kanal)
  const yalnizOneri = ["1", "true"].includes(String((req.query as any).yalniz_oneri ?? ""))
  if (yalnizOneri || q.length < 2) {
    return res.json({ q, sayi: 0, urunler: [], oneriler: oneriler(q, urunler) })
  }
  const { sonuclar } = ara(q, urunler)
  res.json({ q, sayi: sonuclar.length, urunler: sonuclar.map((s) => s.urun), oneriler: oneriler(q, urunler) })
}
