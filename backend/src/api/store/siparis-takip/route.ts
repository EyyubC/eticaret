import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { asama, dhlTakipLinki, isGunuEkle, siparisleriGetir } from "../../../lib/panel"
import { KARGOYA_VERILIS_IS_GUNU } from "../../../lib/katalog-verisi"

// POST /store/siparis-takip { no, eposta } — müşterinin sipariş ve kargo durumu.
// Sipariş no ile e-posta birlikte tutmazsa "bulunamadı" döner; hangisinin yanlış olduğu söylenmez.
export async function POST(req: MedusaRequest<{ no?: string | number; eposta?: string }>, res: MedusaResponse) {
  const no = Number(String(req.body?.no ?? "").replace(/\D/g, ""))
  const eposta = String(req.body?.eposta ?? "").trim().toLowerCase()
  const bulunamadi = () => { throw new MedusaError(MedusaError.Types.NOT_FOUND, "Bu sipariş no ve e-posta ile sipariş bulunamadı") }
  if (!no || !eposta.includes("@")) bulunamadi()
  const [o] = await siparisleriGetir(req.scope, { display_id: no })
  if (!o || String(o.email ?? "").toLowerCase() !== eposta) bulunamadi()
  const a = asama(o)
  if (a === "odeme_bekliyor") bulunamadi()
  const panel = o.metadata?.panel ?? {}
  res.json({
    no: o.display_id, asama: a, tarih: o.created_at, toplam: Number(o.total),
    urunler: (o.items ?? []).map((i: any) => ({ ad: i.product_title ?? i.title, secenek: i.variant_title, adet: Number(i.quantity) })),
    tahmini_kargo_tarihi: isGunuEkle(new Date(o.created_at), KARGOYA_VERILIS_IS_GUNU).toISOString(),
    kargo: panel.takip_no ? { firma: "DHL", takip_no: panel.takip_no, link: dhlTakipLinki(panel.takip_no), tarih: panel.kargo_tarihi ?? null } : null,
  })
}
