import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { katalogUrunleri } from "../../../../lib/katalog-oku"
import { siteHaritasi } from "../../../../lib/seo"

// GET /store/seo/site-haritasi
// { site, dizinlensin, adresler: [{ adres, tur: "sayfa"|"urun"|"kampanya", guncelleme, gorseller? }], robots }
// Vitrin bunu /sitemap.xml ve /robots.txt olarak yayınlar. Yalnız yayındaki ürünler ve süresi sürmekte olan kampanyalar girer.
// dizinlensin=false iken (SEO_ACIK ayarlanmadıysa) robots.txt bütün siteyi kapatır.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const kanal: string | undefined = (req as any).publishable_key_context?.sales_channel_ids?.[0]
  if (!kanal) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Yayın anahtarı bir satış kanalına bağlı değil")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { urunler } = await katalogUrunleri(query, kanal)
  const { data: tarihler } = await query.graph({ entity: "product", fields: ["id", "updated_at"], filters: { id: urunler.map((u: any) => u.id) } })
  const tarih = new Map((tarihler as any[]).map((t) => [t.id, new Date(t.updated_at).toISOString()]))
  const simdi = new Date()
  const { data: kampanyalar } = await query.graph({ entity: "kampanya", fields: ["adres", "baslangic", "bitis", "updated_at"] }).catch(() => ({ data: [] }))
  const yayinda = (kampanyalar as any[]).filter((k) => new Date(k.baslangic) <= simdi && simdi < new Date(k.bitis))
    .map((k) => ({ adres: k.adres, guncelleme: k.updated_at ? new Date(k.updated_at).toISOString() : null }))
  res.json(siteHaritasi(urunler.map((u: any) => ({ ...u, guncelleme: tarih.get(u.id) ?? null })), yayinda))
}
