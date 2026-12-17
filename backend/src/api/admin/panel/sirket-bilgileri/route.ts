import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SIRKET_ALANLARI, eksikAlanlar, sirketOku, sirketYaz } from "../../../../lib/yasal"

// GET /admin/panel/sirket-bilgileri → { bilgiler, alanlar: [{ kod, ad, zorunlu }], eksik }
// Yasal sayfalardaki satıcı bilgileri (unvan, adres, vergi no…). Şirket kurulunca panelden doldurulur.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const bilgiler = await sirketOku(req.scope)
  res.json({ bilgiler, alanlar: SIRKET_ALANLARI, eksik: eksikAlanlar(bilgiler) })
}

// POST /admin/panel/sirket-bilgileri { unvan?, adres?, telefon?, eposta?, mersis_no?, vergi?, kep? } (boş = sil)
export async function POST(req: MedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  const bilgiler = await sirketYaz(req.scope, req.body ?? {})
  res.json({ bilgiler, alanlar: SIRKET_ALANLARI, eksik: eksikAlanlar(bilgiler) })
}
