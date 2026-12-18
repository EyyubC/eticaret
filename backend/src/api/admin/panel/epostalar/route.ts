import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { epostaOlustur } from "../../../../lib/eposta"
import { epostaAyarOku, gercekGonderim } from "../../../../lib/eposta-ayar"

// GET /admin/panel/epostalar → mağazanın gönderdiği son 100 e-posta (yeniden eskiye), içerikleriyle.
// Yerel denemede e-postalar gerçekten gönderilmediği için onay ve şifre bağlantıları buradan açılır.
// Panelden Resend bağlanınca (eposta-ayarlari) e-postalar müşteriye gider; içerik (şifre bağlantıları) artık gösterilmez, yalnız liste kalır.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const bildirim: any = req.scope.resolve(Modules.NOTIFICATION)
  const liste = await bildirim.listNotifications({ channel: "email" }, { take: 100, order: { created_at: "DESC" } })
  const yerel = !gercekGonderim(await epostaAyarOku())
  res.json({
    yerel,
    epostalar: liste.map((n: any) => {
      let icerik: { konu: string; metin: string; html: string } | null = null
      try { icerik = epostaOlustur(n.template, n.data ?? {}) } catch { icerik = null }
      return {
        id: n.id, kime: n.to, sablon: n.template, tarih: n.created_at, durum: n.status,
        konu: icerik?.konu ?? n.template,
        ...(yerel && icerik ? { metin: icerik.metin, html: icerik.html } : {}),
      }
    }),
  })
}
