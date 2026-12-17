import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { favoriSil } from "../../../../../lib/favori"

// DELETE /store/hesap/favoriler/:handle → { favoriler }. Listede yoksa da 200.
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ favoriler: await favoriSil(req.scope, req.auth_context.actor_id, req.params.handle) })
}
