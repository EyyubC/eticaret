import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { favorileriBirlestir } from "../../../../../lib/favori"
import { favoriYanit } from "../hata"

// POST /store/hesap/favoriler/birlestir { handles: string[] } → { favoriler, eklenen, yok_sayilan }.
// Girişten hemen sonra misafir favorileri için bir kez çağrılır.
export async function POST(req: AuthenticatedMedusaRequest<{ handles?: unknown }>, res: MedusaResponse) {
  await favoriYanit(res, async () => favorileriBirlestir(req.scope, req.auth_context.actor_id, req.body?.handles))
}
