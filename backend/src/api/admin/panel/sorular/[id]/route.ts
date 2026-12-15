import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { URUN_SORU } from "../../../../../modules/urun-soru"

// POST /admin/panel/sorular/:id  { cevap?: string, gizle?: boolean }
// Cevap yazılınca soru vitrinde görünür; gizle ile vitrinden kaldırılır (silinmez).
export async function POST(req: MedusaRequest<{ cevap?: string; gizle?: boolean }>, res: MedusaResponse) {
  const servis: any = req.scope.resolve(URUN_SORU)
  const [soru] = await servis.listSorus({ id: req.params.id })
  if (!soru) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Soru bulunamadı")
  const { cevap, gizle } = req.body ?? {}
  const g: Record<string, unknown> = { id: soru.id }
  if (cevap !== undefined) {
    const c = String(cevap).trim()
    if (c.length < 2 || c.length > 1000) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Cevap 2-1000 karakter olmalı")
    Object.assign(g, { cevap: c, durum: "cevaplandi", cevap_tarihi: new Date() })
  }
  if (gizle === true) g.durum = "gizli"
  if (gizle === false) g.durum = soru.cevap || g.cevap ? "cevaplandi" : "bekliyor"
  const [yeni] = await servis.updateSorus([g])
  res.json({ soru: yeni })
}
