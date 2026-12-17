import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { yorumSil } from "../../../../../lib/yorum"

// DELETE /store/hesap/yorumlar/:handle → { silinen } — yalnız kendi değerlendirmesi silinir.
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json(await yorumSil(req.scope, req.auth_context.actor_id, req.params.handle))
}
