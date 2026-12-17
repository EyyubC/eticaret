import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { hesapIadeleri } from "../../../../lib/iade"
import { hesapMusterisi } from "../../../../lib/uyelik"

// GET /store/hesap/iadeler → { talepler, siparisler (talep açılabilecek), sure_gun }. Sözleşme CL-033.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const m = await hesapMusterisi(req.scope, req.auth_context.actor_id)
  res.json(await hesapIadeleri(req.scope, m.id))
}
