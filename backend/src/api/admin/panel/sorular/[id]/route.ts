import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { URUN_SORU } from "../../../../../modules/urun-soru"

// POST /admin/panel/sorular/:id  { cevap?: string, gizle?: boolean, sss?: boolean }
// Cevap yazılınca soru vitrinde görünür; gizle ile vitrinden kaldırılır (silinmez).
// sss: true → cevap o ürünün sayfasında otomatik yanıtlayıcıya girer (yalnız cevaplı ve gizli olmayan soru).
export async function POST(req: MedusaRequest<{ cevap?: string; gizle?: boolean; sss?: boolean }>, res: MedusaResponse) {
  const servis: any = req.scope.resolve(URUN_SORU)
  const [soru] = await servis.listSorus({ id: req.params.id })
  if (!soru) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Soru bulunamadı")
  const { cevap, gizle, sss } = req.body ?? {}
  const g: Record<string, unknown> = { id: soru.id }
  if (cevap !== undefined) {
    const c = String(cevap).trim()
    if (c.length < 2 || c.length > 1000) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cevap 2-1000 karakter olmalı")
    Object.assign(g, { cevap: c, durum: "cevaplandi", cevap_tarihi: new Date() })
  }
  if (gizle === true) g.durum = "gizli"
  if (gizle === false) g.durum = soru.cevap || g.cevap ? "cevaplandi" : "bekliyor"
  if (sss !== undefined) g.sss = sss === true
  if (g.sss === true && !(g.cevap ?? soru.cevap)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Önce cevap yazılmalı")
  if (g.durum === "gizli") g.sss = false
  const [yeni] = await servis.updateSorus([g])
  res.json({ soru: yeni })
}
