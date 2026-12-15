import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { asama, siparisDetayi, siparisleriGetir } from "../../../../../lib/panel"

async function getir(req: MedusaRequest) {
  const [o] = await siparisleriGetir(req.scope, { id: req.params.id })
  if (!o) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Sipariş bulunamadı")
  return o
}

// GET /admin/panel/siparisler/:id
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ siparis: siparisDetayi(await getir(req)) })
}

type Govde = { islem: "onayla" | "kargola" | "teslim" | "iptal"; takip_no?: string }
const IZINLI: Record<Govde["islem"], string[]> = {
  onayla: ["yeni"],
  kargola: ["yeni", "hazirlaniyor", "kargoda"], // kargodayken takip numarası düzeltilebilir
  teslim: ["kargoda"],
  iptal: ["yeni", "hazirlaniyor", "odeme_bekliyor"],
}

// POST /admin/panel/siparisler/:id  { islem, takip_no? }
export async function POST(req: MedusaRequest<Govde>, res: MedusaResponse) {
  const { islem, takip_no } = req.body ?? ({} as Govde)
  if (!IZINLI[islem]) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Bilinmeyen işlem")
  const locking: any = req.scope.resolve(Modules.LOCKING)
  await locking.execute(`panel-siparis:${req.params.id}`, async () => {
    const o = await getir(req)
    const simdiki = asama(o)
    if (!IZINLI[islem].includes(simdiki)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Sipariş "${simdiki}" aşamasındayken bu işlem yapılamaz`)
    }
    const simdi = new Date().toISOString()
    const panel = { ...(o.metadata?.panel ?? {}) }
    if (islem === "iptal") {
      // Medusa iptal akışı stok ayrımını kaldırır; çekilmiş kart ödemesini iade eder.
      await cancelOrderWorkflow(req.scope).run({ input: { order_id: o.id, no_notification: true } })
      panel.iptal_tarihi = simdi
      delete panel.asama
    } else if (islem === "onayla") {
      Object.assign(panel, { asama: "hazirlaniyor", onay_tarihi: simdi })
    } else if (islem === "kargola") {
      const no = String(takip_no ?? "").trim()
      if (!/^[A-Za-z0-9-]{6,40}$/.test(no)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "DHL takip numarasını kontrol et (6-40 harf/rakam)")
      Object.assign(panel, { asama: "kargoda", takip_no: no, kargo_tarihi: panel.kargo_tarihi ?? simdi })
      panel.onay_tarihi ??= simdi
    } else if (islem === "teslim") {
      Object.assign(panel, { asama: "teslim", teslim_tarihi: simdi })
    }
    await (req.scope.resolve(Modules.ORDER) as any).updateOrders([{ id: o.id, metadata: { ...(o.metadata ?? {}), panel } }])
  }, { timeout: 30 })
  res.json({ siparis: siparisDetayi(await getir(req)) })
}
