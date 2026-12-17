import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { panelDetayi, panelIslem } from "../../../../../lib/iade"
import { IADE } from "../../../../../modules/iade"

async function getir(req: MedusaRequest) {
  const [t] = await (req.scope.resolve(IADE) as any).listIadeTalebis({ id: req.params.id }, { take: 1 })
  if (!t) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Talep bulunamadı")
  return t
}

// GET /admin/panel/iadeler/:id
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ talep: await panelDetayi(req.scope, await getir(req)) })
}

// POST /admin/panel/iadeler/:id { islem, ... }
//   onayla | reddet { sebep } | ulasti { urun_durumu: "sorunsuz"|"kullanilmis", fotograflar? }
//   para_iadesi { tutar?, sebep? (kısmi ise zorunlu) } | degisim_kargola { takip_no } | geri_gonder { sebep, takip_no, fotograflar? }
export async function POST(req: AuthenticatedMedusaRequest<Record<string, unknown>>, res: MedusaResponse) {
  const t = await panelIslem(req.scope, req.params.id, req.body ?? {}, req.auth_context?.actor_id)
  res.json({ talep: await panelDetayi(req.scope, t) })
}
