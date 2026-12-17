import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { katalogUrunleri } from "../../../../../lib/katalog-oku"
import { urunSeo } from "../../../../../lib/seo"

// GET /store/seo/urun/:handle
// Ürün sayfasının <head> bilgisi: { baslik, aciklama, kanonik, gorsel, stokta, dizinlensin, og, json_ld }
// Vitrin json_ld'yi <script type="application/ld+json"> içine olduğu gibi koyar (fiyat, stok, numara, iade bilgisi Google'a gider).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const kanal: string | undefined = (req as any).publishable_key_context?.sales_channel_ids?.[0]
  if (!kanal) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Yayın anahtarı bir satış kanalına bağlı değil")
  const { urunler } = await katalogUrunleri(req.scope.resolve(ContainerRegistrationKeys.QUERY), kanal)
  const urun = urunler.find((u: any) => u.handle === req.params.handle)
  if (!urun) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ürün bulunamadı")
  res.json(urunSeo(urun))
}
