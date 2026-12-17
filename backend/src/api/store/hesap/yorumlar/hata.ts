import type { MedusaResponse } from "@medusajs/framework/http"
import { YorumHatasi } from "../../../../lib/yorum"

// Değerlendirme hatalarını sözleşmedeki biçimde döner: 400 { type, kod: "yorum", message, alanlar }.
export async function yorumYanit(res: MedusaResponse, fn: () => Promise<unknown>, durum = 200) {
  try {
    res.status(durum).json(await fn())
  } catch (e: any) {
    if (!(e instanceof YorumHatasi)) throw e
    res.status(400).json({ type: "invalid_data", kod: "yorum", message: e.message, alanlar: e.alanlar })
  }
}
