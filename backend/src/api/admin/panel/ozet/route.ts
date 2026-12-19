import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { siparisleriGetir, siparisOzeti } from "../../../../lib/panel"
import { URUN_SORU } from "../../../../modules/urun-soru"
import { URUN_YORUM } from "../../../../modules/urun-yorum"
import { IADE } from "../../../../modules/iade"

// GET /admin/panel/ozet — panelin ilk ekranı: sayılar, satış toplamları, dikkat isteyen siparişler.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const simdi = new Date()
  const ozetler = (await siparisleriGetir(req.scope)).map((o) => siparisOzeti(o, simdi))
  const sayi = (a: string) => ozetler.filter((o) => o.asama === a).length

  // Gün, hafta (pazartesi) ve ay başı Türkiye saatine göre (UTC+3).
  const tr = new Date(simdi.getTime() + 3 * 3600_000)
  const gunBasi = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate()) - 3 * 3600_000
  const haftaBasi = gunBasi - ((tr.getUTCDay() + 6) % 7) * 86400_000
  const ayBasi = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), 1) - 3 * 3600_000
  // Satış toplamları gerçek siparişlerden, iadeler düşülerek (T-CL-026). Deneme siparişleri ayrıca sayılır.
  const odenmis = ozetler.filter((o) => o.asama !== "iptal" && o.asama !== "odeme_bekliyor")
  const satis = odenmis.filter((o) => !o.deneme)
  const toplam = (bas: number) => Math.round(satis.filter((o) => +new Date(o.tarih) >= bas)
    .reduce((t, o) => t + Math.max(0, o.toplam - o.iade_tutari), 0) * 100) / 100

  const sorular = await (req.scope.resolve(URUN_SORU) as any).listSorus({ durum: "bekliyor" }, { select: ["id"] })
  const yorumlar = await (req.scope.resolve(URUN_YORUM) as any).listYorums({ durum: "bekliyor" }, { select: ["id"] })
  // İşlem bekleyen iade talepleri: onay bekleyen + ürünü gelmiş olanlar.
  const iadeler = await (req.scope.resolve(IADE) as any).listIadeTalebis({ durum: ["bekliyor", "ulasti"] }, { select: ["id"] })
  res.json({
    sayilar: { yeni: sayi("yeni"), hazirlaniyor: sayi("hazirlaniyor"), kargoda: sayi("kargoda"), bekleyen_soru: sorular.length, bekleyen_yorum: yorumlar.length, bekleyen_iade: iadeler.length },
    satis: { bugun: toplam(gunBasi), hafta: toplam(haftaBasi), ay: toplam(ayBasi), bugun_adet: satis.filter((o) => +new Date(o.tarih) >= gunBasi).length,
      deneme_ay: odenmis.filter((o) => o.deneme && +new Date(o.tarih) >= ayBasi).length },
    dikkat: ozetler.filter((o) => o.gecikiyor).map((o) => ({ id: o.id, no: o.no, son_kargo_tarihi: o.son_kargo_tarihi, musteri: o.musteri })),
  })
}
