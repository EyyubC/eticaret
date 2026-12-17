import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { favoriEkle, favorileriGetir } from "../../../../lib/favori"
import { favoriYanit } from "./hata"

// GET /store/hesap/favoriler → { favoriler: [{ handle, eklenme_tarihi }] } (yeniden eskiye). Sözleşme CL-027.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ favoriler: await favorileriGetir(req.scope, req.auth_context.actor_id) })
}

// POST /store/hesap/favoriler { handle } → { favoriler }. Zaten ekliyse değişmez.
export async function POST(req: AuthenticatedMedusaRequest<{ handle?: string }>, res: MedusaResponse) {
  await favoriYanit(res, async () => ({ favoriler: await favoriEkle(req.scope, req.auth_context.actor_id, req.body?.handle) }))
}
