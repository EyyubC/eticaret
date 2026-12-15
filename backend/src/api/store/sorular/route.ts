import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, ProductStatus } from "@medusajs/framework/utils"
import { URUN_SORU } from "../../../modules/urun-soru"

// GET /store/sorular?handle=… — ürünün cevaplanmış soruları (en yeni önce).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const handle = String((req.query as any).handle ?? "")
  if (!handle) return res.json({ sorular: [] })
  const liste = await (req.scope.resolve(URUN_SORU) as any).listSorus(
    { urun_handle: handle, durum: "cevaplandi" }, { order: { cevap_tarihi: "DESC" }, take: 50 })
  res.json({ sorular: liste.map((s: any) => ({ id: s.id, ad: s.ad, soru: s.soru, cevap: s.cevap, tarih: s.cevap_tarihi })) })
}

// POST /store/sorular { handle, soru, ad? } — soru panele "bekliyor" olarak düşer, cevaplanınca görünür.
export async function POST(req: MedusaRequest<{ handle?: string; soru?: string; ad?: string }>, res: MedusaResponse) {
  const { handle, soru, ad } = req.body ?? {}
  const metin = String(soru ?? "").trim()
  if (metin.length < 5 || metin.length > 500) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Soru 5-500 karakter olmalı")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [urun] } = await query.graph({ entity: "product", fields: ["title", "handle", "status"], filters: { handle: String(handle ?? "") } })
  if (!urun || (urun as any).status !== ProductStatus.PUBLISHED) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Ürün bulunamadı")
  const servis: any = req.scope.resolve(URUN_SORU)
  // Aynı ürüne aynı metin ikinci kez gönderilirse yeni kayıt açılmaz.
  const [ayni] = await servis.listSorus({ urun_handle: (urun as any).handle, soru: metin })
  if (!ayni) {
    const gosterilen = String(ad ?? "").trim().slice(0, 40) || null
    await servis.createSorus({ urun_handle: (urun as any).handle, urun_adi: (urun as any).title, soru: metin, ad: gosterilen })
  }
  res.status(201).json({ tamam: true })
}
