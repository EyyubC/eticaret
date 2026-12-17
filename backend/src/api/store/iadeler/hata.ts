import type { MedusaResponse } from "@medusajs/framework/http"
import { IadeHatasi } from "../../../lib/iade"

// İade talebi hatalarını sözleşmedeki biçimde döner: 400 { type, kod: "iade", message, alanlar }.
export async function iadeYanit(res: MedusaResponse, fn: () => Promise<unknown>, durum = 200) {
  try {
    res.status(durum).json(await fn())
  } catch (e: any) {
    if (!(e instanceof IadeHatasi)) throw e
    res.status(400).json({ type: "invalid_data", kod: "iade", message: e.message, alanlar: e.alanlar })
  }
}
