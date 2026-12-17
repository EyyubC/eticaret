import type { MedusaResponse } from "@medusajs/framework/http"

// Favori hatalarını sözleşmedeki biçimde döner: 400 { type, kod: "favori", message, alanlar: { handle } }.
export async function favoriYanit(res: MedusaResponse, fn: () => Promise<unknown>) {
  try {
    res.json(await fn())
  } catch (e: any) {
    if (!e?.favori) throw e
    res.status(400).json({ type: "invalid_data", kod: "favori", message: e.message, alanlar: { handle: e.favori } })
  }
}
