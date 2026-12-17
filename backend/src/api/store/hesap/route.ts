import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bagliOlmayanSiparisSayisi, hesapMusterisi, hesapOzeti } from "../../../lib/uyelik"

// GET /store/hesap → { hesap: { ad, soyad, eposta, telefon, eposta_dogrulandi, bagli_olmayan_siparis, ... } }
// Giriş gerekir (Authorization: Bearer <token> ya da oturum çerezi). Ad/telefon değişikliği: POST /store/customers/me.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const m = await hesapMusterisi(req.scope, req.auth_context?.actor_id)
  res.json({ hesap: hesapOzeti(m, await bagliOlmayanSiparisSayisi(req.scope, m)) })
}
