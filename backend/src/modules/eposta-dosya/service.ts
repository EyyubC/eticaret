import { AbstractNotificationProviderService, MedusaError } from "@medusajs/framework/utils"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { epostaAyarOku, gercekGonderim, resendGonder } from "../../lib/eposta-ayar"

type Secenekler = { klasor?: string }

// Mağaza e-postalarının gönderimi.
// - Her e-posta bir HTML dosyası olarak klasöre yazılır (yedek; panelin "E-postalar" ekranı da listeyi gösterir).
// - Panelden Resend API anahtarı ve gönderen adresi girildiyse (T-CL-023) e-posta Resend ile müşteriye de gönderilir.
//   Gönderim hata verirse bildirim "gönderilemedi" olarak işaretlenir; asıl işlem (sipariş, kargo) bozulmaz.
// E-postaları üreten kod (src/lib/eposta.ts) gönderim yolundan bağımsızdır.
export default class EpostaDosyaService extends AbstractNotificationProviderService {
  static identifier = "eposta-dosya"
  private klasor: string

  constructor(_: unknown, secenekler: Secenekler = {}) {
    super()
    this.klasor = path.resolve(secenekler.klasor || process.env.EPOSTA_KLASORU || "private/giden-epostalar")
  }

  async send(n: any) {
    if (!n?.to) throw new MedusaError(MedusaError.Types.INVALID_DATA, "E-posta alıcısı yok")
    const konu = n.content?.subject ?? n.template
    const html = n.content?.html ?? kacir(n.content?.text ?? "")
    const zaman = new Date().toISOString().replace(/[:.]/g, "-")
    const ad = `${zaman}_${String(n.template).replace(/[^a-z0-9-]/gi, "")}_${String(n.to).replace(/[^a-z0-9@.-]/gi, "_")}.html`
    const ust = `<!-- Kime: ${kacir(n.to)} | Konu: ${kacir(konu)} -->\n`
    await mkdir(this.klasor, { recursive: true })
    await writeFile(path.join(this.klasor, ad), ust + html, "utf8")

    const ayar = await epostaAyarOku()
    if (!gercekGonderim(ayar)) return { id: ad }
    const id = await resendGonder(ayar, { kime: String(n.to), konu: String(konu), html, metin: n.content?.text })
    return { id: id || ad }
  }
}

const kacir = (s: unknown) => String(s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!)
