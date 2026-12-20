import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { asama, dhlTakipLinki, siparisDetayi, siparisleriGetir } from "../../../../../lib/panel"
import { epostaGonder, vitrinUrl } from "../../../../../lib/eposta"
import { kargoOncesiTamCayma } from "../../../../../lib/iade"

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
  let kargoEpostasi = null as { o: any; no: string } | null
  let teslimEpostasi = null as any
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
      if (await kargoOncesiTamCayma(req.scope, o)) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Siparişin tamamı için cayma bildirimi var. İadeler ekranından bildirimi işleme al.")
      }
      const no = String(takip_no ?? "").trim()
      if (!/^[A-Za-z0-9-]{6,40}$/.test(no)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "DHL takip numarasını kontrol et (6-40 harf/rakam)")
      Object.assign(panel, { asama: "kargoda", takip_no: no, kargo_tarihi: panel.kargo_tarihi ?? simdi })
      panel.onay_tarihi ??= simdi
      if (o.metadata?.panel?.takip_no !== no) kargoEpostasi = { o, no }
    } else if (islem === "teslim") {
      Object.assign(panel, { asama: "teslim", teslim_tarihi: simdi })
      teslimEpostasi = o
    }
    await (req.scope.resolve(Modules.ORDER) as any).updateOrders([{ id: o.id, metadata: { ...(o.metadata ?? {}), panel } }])
  }, { timeout: 30 })
  const ke = kargoEpostasi as { o: any; no: string } | null
  if (ke?.o.email) {
    // Takip numarası düzeltilirse müşteriye yeni numarayla bir e-posta daha gider.
    const { o, no } = ke
    await epostaGonder(req.scope, o.email, "kargoya-verildi", {
      ad: o.shipping_address?.first_name ?? null, no: Number(o.display_id), takip_no: no, takip_link: dhlTakipLinki(no),
      link: `${vitrinUrl()}/takip?no=${o.display_id}`,
    }, `kargoya-verildi:${o.id}:${no}`)
  }
  const te = teslimEpostasi as any
  if (te?.email) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: [m] } = await query.graph({ entity: "order", fields: ["customer.has_account"], filters: { id: te.id } })
    const uye = !!(m as any)?.customer?.has_account
    await epostaGonder(req.scope, te.email, "teslim-edildi", {
      ad: te.shipping_address?.first_name ?? null, no: Number(te.display_id), uye,
      link: uye ? `${vitrinUrl()}/hesap` : `${vitrinUrl()}/takip?no=${te.display_id}`,
    }, `teslim-edildi:${te.id}`)
  }
  res.json({ siparis: siparisDetayi(await getir(req)) })
}
