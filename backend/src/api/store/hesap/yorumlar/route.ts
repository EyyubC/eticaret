import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { hesapYorumlari, yorumYaz } from "../../../../lib/yorum"
import { yorumYanit } from "./hata"

// GET /store/hesap/yorumlar → { yorumlanabilir: [...], yorumlarim: [...] }. Sözleşme CL-029.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json(await hesapYorumlari(req.scope, req.auth_context.actor_id))
}

// POST /store/hesap/yorumlar { handle, puan, metin?, kalip?, isim_gizle? } → { yorum }
// Aynı ürüne ikinci gönderim mevcut değerlendirmeyi günceller; her iki durumda onaya düşer.
export async function POST(req: AuthenticatedMedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  await yorumYanit(res, async () => ({ yorum: await yorumYaz(req.scope, req.auth_context.actor_id, req.body ?? {}) }))
}
