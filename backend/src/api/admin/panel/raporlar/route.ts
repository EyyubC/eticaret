import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { siparisleriGetir, siparisOzeti } from "../../../../lib/panel"
import { raporOlustur } from "../../../../lib/rapor"

// GET /admin/panel/raporlar?gun=30[&deneme=1]  (gun: 7 | 30 | 90 | 365, varsayılan 30; deneme=1 deneme siparişlerini de sayar)
// { donem, toplam: { siparis, adet, ciro (iadeler düşülmüş), brut_ciro, iade, ortalama_sepet, iptal, deneme_haric }, deneme_dahil, gunluk: [{ gun, siparis, adet, ciro }],
//   aylik: [{ ay, … }] (son 12 ay), en_cok_satan: [{ ad, handle, gorsel, adet, ciro, numaralar }], numaralar: [{ numara, adet, oran }] }
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const gun = Number((req.query as any).gun ?? 30)
  if (![7, 30, 90, 365].includes(gun)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "gun 7, 30, 90 ya da 365 olmalı")
  const simdi = new Date()
  // Aylık tablo 12 ayı kapsadığı için son 366 günün siparişleri okunur.
  const sinir = new Date(+simdi - 366 * 86400_000)
  const ozetler = (await siparisleriGetir(req.scope, { created_at: { $gte: sinir } }, 5000)).map((o) => siparisOzeti(o, simdi))
  res.json(raporOlustur(ozetler, gun, simdi, String((req.query as any).deneme ?? "") === "1"))
}
